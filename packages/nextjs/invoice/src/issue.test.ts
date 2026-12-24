// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService, type CustomerName } from "./service";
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
  db = client.db(`issue_${(databases += 1)}`);
  await createInvoiceStore(db).ensureIndexes();
});

const ready: FieldValues = {
  sellerName: "$sellerName",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "30",
  billingAddress: "1 Main St",
  taxRate: "10",
  language: "",
  reminderSchedule: "",
};
const rows = [{ description: "$$ROOT", quantity: "2", unitPrice: "10" }];
const NOW = new Date("2026-03-04T10:20:30Z");
const DUE = new Date("2026-04-03T10:20:30Z");
const SNAPSHOT = {
  sellerName: "$sellerName",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  customerName: "Acme",
  billingAddress: "1 Main St",
  currency: "EUR",
  paymentTerms: 30,
  taxRate: 10,
  lineItems: [{ description: "$$ROOT", quantity: 2, unitPrice: 10 }],
  totals: { subtotal: 2000, tax: 200, total: 2200 },
};
const ISSUED = { ok: true, number: "INV-0001", issuedAt: NOW, dueDate: DUE, snapshot: SNAPSHOT };

const acme: CustomerName = async () => " Acme ";
const service = (store: InvoiceStore = createInvoiceStore(db), name: CustomerName = acme, now = () => NOW) =>
  createInvoiceService(store, async () => true, now, undefined, name);

async function draft(change: Partial<FieldValues> = {}) {
  const result = await service().create("u1", { ...ready, ...change }, rows);
  return result.ok ? result.id : "";
}

const stored = (id: string) => db.collection("invoices").findOne({ _id: new ObjectId(id) });
const counter = async () =>
  (await db.collection<{ _id: string; last: number }>("invoice_number_counters").findOne({ _id: "u1" }))?.last ?? 0;

/** A store whose issue write is preceded by `before`, to change the draft after its check. */
function intercepted(before: (attempt: number) => Promise<unknown>) {
  const store = createInvoiceStore(db);
  let attempts = 0;
  const writes: boolean[] = [];
  const wrapped: InvoiceStore = {
    ...store,
    async writeIssue(...args) {
      await before((attempts += 1));
      writes.push(await store.writeIssue(...args));
      return writes.at(-1)!;
    },
  };
  return { store: wrapped, writes };
}

const edit = (id: string, change: Partial<FieldValues>) => service().update("u1", id, { ...ready, ...change }, rows);

describe("issue", () => {
  it("stores the status, number, dates and complete snapshot and returns them", async () => {
    const id = await draft();
    const before = await stored(id);
    expect(await service().issue("u1", id)).toEqual(ISSUED);
    const after = await stored(id);
    expect(after).toMatchObject({ status: "issued", number: "INV-0001", issuedAt: NOW, dueDate: DUE });
    expect(after?.snapshot).toEqual(SNAPSHOT);
    expect(after!.updatedAt.getTime()).toBeGreaterThan(before!.updatedAt.getTime());
  });

  it("issues once for concurrent calls and a later retry", async () => {
    const id = await draft();
    const { store, writes } = intercepted(async () => undefined);
    const results = await Promise.all(Array.from({ length: 8 }, () => service(store).issue("u1", id)));
    const first = await stored(id);
    const later = service(store, acme, () => new Date("2027-01-01"));
    for (const result of [...results, await later.issue("u1", id)]) {
      expect(result).toEqual(results[0]);
    }
    expect(results[0]).toMatchObject({ ok: true, number: first?.number });
    expect(writes.filter(Boolean)).toHaveLength(1);
    expect(await stored(id)).toEqual(first);
  });

  it("returns the issued values after payment, writing nothing", async () => {
    const id = await draft();
    await service().issue("u1", id);
    await service().setStatus("u1", id, "paid");
    const paid = await stored(id);
    expect(await service().issue("u1", id)).toEqual(ISSUED);
    expect(await stored(id)).toEqual(paid);
    expect(await counter()).toBe(1);
  });

});

describe("issue racing a change", () => {
  it("checks an edited draft again, so the snapshot is the checked content", async () => {
    const id = await draft();
    const { store } = intercepted(async (attempt) => attempt === 1 && edit(id, { billingAddress: "2 New Rd" }));
    const result = await service(store).issue("u1", id);
    expect(result).toMatchObject({ number: "INV-0001", snapshot: { billingAddress: "2 New Rd" } });
    expect(await counter()).toBe(1);
  });

  it("refuses a draft made incomplete between the check and the write", async () => {
    const id = await draft();
    const { store } = intercepted(async () => edit(id, { sellerName: "" }));
    expect(await service(store).issue("u1", id)).toMatchObject({ ok: false, reason: "incomplete" });
    expect(await stored(id)).toMatchObject({ status: "draft" });
  });

  it("keeps the number and dates of a draft numbered between the check and the write", async () => {
    const id = await draft();
    const assigned = new Date("2026-02-01T00:00:00Z");
    const other = service(undefined, acme, () => assigned);
    const { store } = intercepted(async (attempt) => attempt === 1 && other.assignNumber("u1", id));
    const result = await service(store).issue("u1", id);
    const numbered = { number: "INV-0002", issuedAt: assigned, dueDate: new Date("2026-03-03T00:00:00Z") };
    expect(result).toMatchObject(numbered);
    expect(await stored(id)).toMatchObject(numbered);
    expect(await service().assignNumber("u1", id)).toEqual({ ok: false, reason: "not-draft" });
  });

  it("gives up on a draft that changes before every write", async () => {
    const id = await draft();
    const { store, writes } = intercepted((attempt) => edit(id, { billingAddress: `${attempt} Rd` }));
    await expect(service(store).issue("u1", id)).rejects.toThrow("kept changing");
    expect(writes).toEqual([false, false, false]);
    expect(await stored(id)).toMatchObject({ status: "draft" });
    expect(await counter()).toBe(1);
  });
});

describe("issue refusals", () => {
  const refused = async (id: string, reason: string, owner = "u1", name: CustomerName = acme) => {
    const before = await db.collection("invoices").find().toArray();
    expect(await service(undefined, name).issue(owner, id)).toMatchObject({ ok: false, reason });
    expect(await db.collection("invoices").find().toArray()).toEqual(before);
    expect(await counter()).toBe(0);
  };

  it("refuses an incomplete draft, an unknown or malformed id and another owner's invoice", async () => {
    await refused(await draft({ sellerName: "" }), "incomplete");
    await refused("0".repeat(24), "not-found");
    await refused("nope", "not-found");
    await refused(await draft(), "not-found", "u2");
  });

  it("refuses an invoice past draft that has no snapshot", async () => {
    const id = await draft();
    await service().setStatus("u1", id, "due-soon");
    await refused(id, "not-draft");
  });

  it.each([null, "  "])("never stores a customer name of %j", async (name) => {
    const id = await draft();
    await refused(id, "incomplete", "u1", async () => name);
  });

  it("issues nothing when no name lookup is wired in", async () => {
    const on = createInvoiceService(createInvoiceStore(db), async () => true);
    expect(await on.issue("u1", await draft())).toMatchObject({ ok: false, reason: "incomplete" });
  });
});
