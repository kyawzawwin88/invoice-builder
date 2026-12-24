// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { formatNumber } from "./assign-number";
import { createInvoiceService, type InvoiceService } from "./service";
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
  db = client.db(`assign_${(databases += 1)}`);
  await createInvoiceStore(db).ensureIndexes();
});

const ready: FieldValues = {
  sellerName: "Ada Studio",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "30",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};
const rows = [{ description: "Design", quantity: "1", unitPrice: "10" }];
const NOW = new Date("2026-03-04T10:20:30Z");

const service = (now = () => NOW, store: InvoiceStore = createInvoiceStore(db)) =>
  createInvoiceService(store, async () => true, now);

async function draft(change: Partial<FieldValues> = {}, ownerId = "u1", on: InvoiceService = service()) {
  const result = await on.create(ownerId, { ...ready, ...change }, rows);
  return result.ok ? result.id : "";
}

const stored = (id: string) => db.collection("invoices").findOne({ _id: new ObjectId(id) });
const counter = async (ownerId = "u1") =>
  (await db.collection<{ _id: string; last: number }>("invoice_number_counters").findOne({ _id: ownerId }))?.last ?? 0;

/** A store whose assignment write is preceded by `before`, to change the draft after its check. */
function intercepted(before: (attempt: number) => Promise<unknown>): InvoiceStore {
  const store = createInvoiceStore(db);
  let attempts = 0;
  return {
    ...store,
    async writeAssignment(...args) {
      await before((attempts += 1));
      return store.writeAssignment(...args);
    },
  };
}

describe("assignNumber", () => {
  it("stores the number, issue date and due date together and returns them", async () => {
    const id = await draft();
    const assigned = { number: "INV-0001", issuedAt: NOW, dueDate: new Date("2026-04-03T10:20:30Z") };
    expect(await service().assignNumber("u1", id)).toEqual({ ok: true, ...assigned });
    expect(await stored(id)).toMatchObject({ ...assigned, status: "draft" });
  });

  it("uses the current time by default", async () => {
    const before = Date.now();
    const on = createInvoiceService(createInvoiceStore(db), async () => true);
    const result = await on.assignNumber("u1", await draft());
    expect(result.ok && result.issuedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it.each([
    ["2026-03-04T23:59:59Z", "0", "2026-03-04"],
    ["2026-01-31T12:00:00Z", "30", "2026-03-02"],
    ["2027-12-31T23:30:00Z", "30", "2028-01-30"],
    ["2028-02-28T00:00:00Z", "30", "2028-03-29"],
    ["2028-02-28T00:00:00Z", "365", "2029-02-27"],
    ["2026-03-01T00:00:00Z", "365", "2027-03-01"],
  ])("is due for an issue at %s with %s days on %s", async (issued, paymentTerms, due) => {
    const id = await draft({ paymentTerms });
    const result = await service(() => new Date(issued)).assignNumber("u1", id);
    expect(result.ok && result.dueDate.toISOString().slice(0, 10)).toBe(due);
  });

  it("pads to four digits and never truncates", () => {
    expect([1, 9999, 10000, 123456].map(formatNumber)).toEqual(["INV-0001", "INV-9999", "INV-10000", "INV-123456"]);
  });
});

describe("assignNumber under concurrency", () => {
  it("numbers many drafts uniquely, each owner from 1", async () => {
    const owners = ["u1", "u2"];
    const ids = await Promise.all(
      owners.map((owner) => Promise.all(Array.from({ length: 25 }, () => draft({}, owner)))),
    );
    const results = await Promise.all(
      owners.map((owner, i) => Promise.all(ids[i].map((id) => service().assignNumber(owner, id)))),
    );
    const expected = Array.from({ length: 25 }, (_, i) => formatNumber(i + 1));
    for (const perOwner of results) {
      expect(perOwner.map((result) => result.ok && result.number).sort()).toEqual(expected);
    }
  });

  it("gives one number and one pair of dates to racing and repeated calls on one draft", async () => {
    const id = await draft();
    let tick = 0;
    const on = service(() => new Date(NOW.getTime() + (tick += 1) * 1000));
    const results = await Promise.all(Array.from({ length: 10 }, () => on.assignNumber("u1", id)));
    const { number, issuedAt, dueDate } = (await stored(id))!;
    results.push(await on.assignNumber("u1", id));
    for (const result of results) {
      expect(result).toEqual({ ok: true, number, issuedAt, dueDate });
    }
  });
});

describe("assignNumber on a draft edited after its check", () => {
  it("checks again, follows the new terms and reuses the allocated number", async () => {
    const id = await draft();
    const edit = () => service().update("u1", id, { ...ready, paymentTerms: "7" }, rows);
    const on = service(() => NOW, intercepted(async (attempt) => attempt === 1 && edit()));
    expect(await on.assignNumber("u1", id)).toMatchObject({
      number: "INV-0001",
      dueDate: new Date("2026-03-11T10:20:30Z"),
    });
    expect(await counter()).toBe(1);
  });

  it("does not number content that became incomplete", async () => {
    const id = await draft();
    const edit = () => service().update("u1", id, { ...ready, sellerName: "" }, rows);
    const result = await service(() => NOW, intercepted(edit)).assignNumber("u1", id);
    expect(result).toMatchObject({ ok: false, reason: "incomplete" });
    expect(await stored(id)).not.toHaveProperty("number");
  });

  it.each([
    ["is no longer a draft", "not-draft", (id: string) => service().setStatus("u1", id, "paid")],
    ["is gone", "not-found", (id: string) => db.collection("invoices").deleteOne({ _id: new ObjectId(id) })],
  ])("is refused when the invoice %s", async (_, reason, change) => {
    const id = await draft();
    const on = service(() => NOW, intercepted(() => change(id)));
    expect(await on.assignNumber("u1", id)).toEqual({ ok: false, reason });
  });

  it("gives up after three writes on a draft that keeps changing", async () => {
    const id = await draft();
    const edit = () => service().update("u1", id, ready, rows);
    await expect(service(() => NOW, intercepted(edit)).assignNumber("u1", id)).rejects.toThrow("kept changing");
    expect(await stored(id)).not.toHaveProperty("number");
    expect(await counter()).toBe(1);
  });

  it("returns the winner's values when the last write loses", async () => {
    const id = await draft();
    const change = (attempt: number) =>
      attempt < 3 ? service().update("u1", id, ready, rows) : service().assignNumber("u1", id);
    const result = await service(() => NOW, intercepted(change)).assignNumber("u1", id);
    expect(result).toMatchObject({ ok: true, number: "INV-0002" });
    expect((await stored(id))!.number).toBe("INV-0002");
  });
});

describe("assignNumber refusals", () => {
  it("writes nothing and consumes no number", async () => {
    const incomplete = await draft({ sellerName: "" });
    const paid = await draft();
    await service().setStatus("u1", paid, "paid");
    const others = await draft({}, "u2");
    const before = await db.collection("invoices").find().toArray();
    const reasons = [incomplete, paid, others, new ObjectId().toHexString(), "nope"].map(async (id) => {
      const result = await service().assignNumber("u1", id);
      return !result.ok && result.reason;
    });
    expect(await Promise.all(reasons)).toEqual(["incomplete", "not-draft", "not-found", "not-found", "not-found"]);
    expect(await db.collection("invoices").find().toArray()).toEqual(before);
    expect(await db.collection("invoice_number_counters").countDocuments()).toBe(0);
  });

  it("refuses a numbered draft made incomplete, or no longer a draft, keeping its values", async () => {
    const id = await draft();
    await service().assignNumber("u1", id);
    await service().update("u1", id, { ...ready, sellerName: "" }, rows);
    const before = await stored(id);
    expect(await service().assignNumber("u1", id)).toMatchObject({ ok: false, reason: "incomplete" });
    expect(await stored(id)).toEqual(before);
    await service().setStatus("u1", id, "paid");
    expect(await service().assignNumber("u1", id)).toEqual({ ok: false, reason: "not-draft" });
    expect(await stored(id)).toMatchObject({ number: "INV-0001", issuedAt: NOW });
  });
});

describe("number index", () => {
  it("rejects a duplicate number for one owner only", async () => {
    const invoices = db.collection("invoices");
    await invoices.insertOne({ ownerId: "u1", number: "INV-0001" });
    await expect(invoices.insertOne({ ownerId: "u1", number: "INV-0001" })).rejects.toMatchObject({ code: 11000 });
    await expect(invoices.insertOne({ ownerId: "u2", number: "INV-0001" })).resolves.toBeDefined();
  });

  it("lets unnumbered invoices coexist, load and save", async () => {
    await db.collection("invoices").insertOne({ ownerId: "u1", number: null });
    await db.collection("invoices").insertOne({ ownerId: "u1", number: null });
    const [first, second] = [await draft(), await draft()];
    expect(await service().get("u1", first)).toEqual(ready);
    expect(await service().update("u1", second, ready, rows)).toEqual({ ok: true });
  });
});

describe("editing after assignment", () => {
  it("keeps the number and issue date and recalculates the due date", async () => {
    const id = await draft();
    await service().assignNumber("u1", id);
    await service().update("u1", id, { ...ready, paymentTerms: "0" }, rows);
    expect(await stored(id)).toMatchObject({ number: "INV-0001", issuedAt: NOW, dueDate: NOW });
  });

  it("writes no number or dates on an unnumbered draft", async () => {
    const id = await draft();
    await service().update("u1", id, { ...ready, paymentTerms: "7" }, rows);
    const doc = await stored(id);
    for (const field of ["number", "issuedAt", "dueDate"]) {
      expect(doc).not.toHaveProperty(field);
    }
  });

  it("leaves the due date of a numbered non-draft alone", async () => {
    const id = await draft();
    await service().assignNumber("u1", id);
    await service().setStatus("u1", id, "due-soon");
    const { dueDate } = (await stored(id))!;
    await service().update("u1", id, { ...ready, paymentTerms: "0" }, rows);
    expect((await stored(id))!.dueDate).toEqual(dueDate);
  });

  it("stores $ text literally and replaces nested values", async () => {
    const id = await draft();
    await db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $set: { "totals.stale": 1 } });
    const values = { ...ready, billingAddress: "$ownerId", sellerName: "$$ROOT" };
    await service().update("u1", id, values, [{ description: "$status", quantity: "1", unitPrice: "2" }]);
    const doc = (await stored(id))!;
    expect(doc).toMatchObject({ billingAddress: "$ownerId", sellerName: "$$ROOT", taxRate: null });
    expect(doc.lineItems).toEqual([{ description: "$status", quantity: 1, unitPrice: 2 }]);
    expect(doc.totals).toEqual({ subtotal: 200, tax: 0, total: 200 });
  });

  it("advances updatedAt even when the clock does not", async () => {
    const id = await draft();
    await service().update("u1", id, ready, rows);
    expect((await stored(id))!.updatedAt).toEqual(new Date(NOW.getTime() + 1));
  });
});
