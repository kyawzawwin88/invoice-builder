// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { createInvoiceStore, type InvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let databases = 0;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(async () => {
  db = client.db(`draft_only_${(databases += 1)}`);
  await createInvoiceStore(db).ensureIndexes();
});

const ready: FieldValues = {
  sellerName: "Seller",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "30",
  billingAddress: "1 Main St",
  taxRate: "10",
  language: "",
  reminderSchedule: "",
};
const changed = { ...ready, billingAddress: "2 New St" };
const invalid = { ...ready, customerId: "", currency: "nope" };
const rows = [{ description: "Work", quantity: "2", unitPrice: "10" }];
const NOW = new Date("2026-03-04T10:20:30Z");
const MISSING = "0".repeat(24);

const service = (store: InvoiceStore = createInvoiceStore(db)) =>
  createInvoiceService(store, async () => true, () => NOW, undefined, async () => "Acme");

async function draft() {
  const result = await service().create("u1", ready, rows);
  return result.ok ? result.id : "";
}

const stored = (id: string) => db.collection("invoices").findOne({ _id: new ObjectId(id) });
const patch = (id: string, fields: object) => db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $set: fields });
const edit = (id: string) => createInvoiceStore(db).updateOwned(id, "u1", { ...details, billingAddress: "2 New St" }, NOW);
const remove = (id: string) => createInvoiceStore(db).deleteOwned(id, "u1");

const details = {
  customerId: "c1",
  currency: "EUR",
  paymentTerms: 30,
  billingAddress: "1 Main St",
  taxRate: null,
  lineItems: [],
  totals: { subtotal: 0, tax: 0, total: 0 },
} as never as Parameters<InvoiceStore["updateOwned"]>[2] & object;

const LOCKED = [
  ["issued", { status: "issued" }],
  ["due soon", { status: "due-soon" }],
  ["overdue", { status: "overdue" }],
  ["paid", { status: "paid" }],
  ["a draft status with a snapshot", { snapshot: { customerId: "c1" } }],
] as const;

describe("draft-only writes in the store", () => {
  it.each(LOCKED)("refuses to edit or delete %s, leaving it as it was", async (_name, fields) => {
    const id = await draft();
    await patch(id, fields);
    const before = await stored(id);
    expect(await edit(id)).toBe(false);
    expect(await remove(id)).toBe(false);
    expect(await stored(id)).toEqual(before);
  });

  it("edits and deletes the owner's draft", async () => {
    const id = await draft();
    expect(await edit(id)).toBe(true);
    expect((await stored(id))?.billingAddress).toBe("2 New St");
    expect(await remove(id)).toBe(true);
    expect(await stored(id)).toBeNull();
  });

  it("never edits or deletes by another owner's, an unknown or a malformed id", async () => {
    const id = await draft();
    const store = createInvoiceStore(db);
    expect(await store.deleteOwned(id, "u2")).toBe(false);
    expect(await store.deleteOwned(MISSING, "u1")).toBe(false);
    expect(await store.deleteOwned("not-an-id", "u1")).toBe(false);
    expect(await store.updateOwned("not-an-id", "u1", details, NOW)).toBe(false);
    expect(await stored(id)).not.toBeNull();
  });
});

describe("draft-only edit and delete in the service", () => {
  it.each(LOCKED)("says %s is no longer a draft, also for invalid fields", async (_name, fields) => {
    const id = await draft();
    await patch(id, fields);
    const before = await stored(id);
    const refused = { ok: false, notDraft: true };
    expect(await service().update("u1", id, changed, rows)).toEqual(refused);
    expect(await service().update("u1", id, invalid, rows)).toEqual(refused);
    expect(await service().delete("u1", id)).toEqual(refused);
    expect(await service().issuanceCheck("u1", id)).toEqual({ ok: false, reason: "not-draft" });
    expect((await service().detail("u1", id))?.draft).toBe(false);
    expect(await stored(id)).toEqual(before);
  });

  it("refuses both once the invoice is issued after it was loaded", async () => {
    const id = await draft();
    expect((await service().detail("u1", id))?.draft).toBe(true);
    await service().issue("u1", id);
    const before = await stored(id);
    expect(await service().update("u1", id, changed, rows)).toEqual({ ok: false, notDraft: true });
    expect(await service().delete("u1", id)).toEqual({ ok: false, notDraft: true });
    expect(await stored(id)).toEqual(before);
  });

  it.each([
    ["another owner's", "u2", undefined],
    ["an unknown", "u1", MISSING],
    ["a malformed", "u1", "not-an-id"],
  ])("answers not found for %s id", async (_name, owner, other) => {
    const own = await draft();
    const before = await stored(own);
    const id = other ?? own;
    expect(await service().update(owner, id, invalid, rows)).toEqual({ ok: false, notFound: true });
    expect(await service().delete(owner, id)).toEqual({ ok: false, notFound: true });
    expect(await stored(own)).toEqual(before);
  });
});

describe("a change between the draft check and the write", () => {
  /** A service whose invoice changes after the edit was checked and before it is written. */
  function racing(change: (id: string) => Promise<unknown>) {
    const store = createInvoiceStore(db);
    return service({
      ...store,
      async updateOwned(...args) {
        await change(args[0]);
        return store.updateOwned(...args);
      },
    });
  }

  it("writes nothing onto an invoice issued in between", async () => {
    const id = await draft();
    let issued: unknown;
    const result = await racing(async () => {
      await service().issue("u1", id);
      issued = await stored(id);
    }).update("u1", id, changed, rows);
    expect(result).toEqual({ ok: false, notDraft: true });
    expect(await stored(id)).toEqual(issued);
  });

  it("answers not found for a draft deleted in between", async () => {
    const id = await draft();
    expect(await racing(remove).update("u1", id, changed, rows)).toEqual({ ok: false, notFound: true });
  });
});

describe("a deleted draft", () => {
  it("keeps its number from being used again", async () => {
    const first = await draft();
    expect(await service().assignNumber("u1", first)).toMatchObject({ number: "INV-0001" });
    expect(await service().delete("u1", first)).toEqual({ ok: true });
    expect(await service().issue("u1", await draft())).toMatchObject({ number: "INV-0002" });
  });

  it("leaves no tombstone, so an unfinished series period gets one new draft", async () => {
    const source = { seriesId: "s1", period: "2026-03" };
    const first = await service().createForSeries("u1", source, ready, rows);
    await service().delete("u1", first.ok ? first.id : "");
    const second = await service().createForSeries("u1", source, ready, rows);
    expect(second).toMatchObject({ ok: true, created: true });
    expect(await service().createForSeries("u1", source, ready, rows)).toMatchObject({ created: false });
    expect(await db.collection("invoices").countDocuments()).toBe(1);
  });
});
