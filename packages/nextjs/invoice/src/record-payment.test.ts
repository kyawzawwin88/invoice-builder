// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import type { PaymentValues } from "./payment-rules";
import { createInvoiceService } from "./service";
import { createInvoiceStore, type InvoiceStore } from "./store";
import { startMongo } from "./test-support";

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

beforeEach(() => {
  db = client.db(`record_payment_${(databases += 1)}`);
});

const NOW = new Date("2026-03-20T12:00:00Z");
const MISSING = "0".repeat(24);
const service = (store: InvoiceStore = createInvoiceStore(db)) =>
  createInvoiceService(store, async () => true, () => NOW);

const totals = (total: number) => ({ subtotal: total, tax: 0, total });

async function invoice(fields: object = {}) {
  const { insertedId } = await db.collection("invoices").insertOne({
    ownerId: "u1",
    status: "issued",
    currency: "USD",
    taxRate: null,
    lineItems: [],
    paymentTerms: 30,
    billingAddress: "1 Main St",
    customerId: "c1",
    createdAt: new Date("2026-03-01T00:00:00Z"),
    updatedAt: new Date("2026-03-04T00:00:00Z"),
    issuedAt: new Date("2026-03-04T00:00:00Z"),
    snapshot: { currency: "USD", totals: totals(10000), lineItems: [] },
    ...fields,
  });
  return insertedId.toHexString();
}

const payment = (amount: string, reference = "TX-1", date = "2026-03-10"): PaymentValues => ({ amount, date, reference });
const pay = (id: string, values: PaymentValues, owner = "u1") => service().recordPayment(owner, id, values);
const stored = async (id: string) => (await db.collection("invoices").findOne({ _id: new ObjectId(id) }))!;
const balance = async (id: string) => (await service().detail("u1", id))?.balanceDue;
const day = (text: string) => new Date(`${text}T00:00:00Z`);

describe("recording a payment", () => {
  it("stores a partial payment, lowering the balance and leaving status and paid date", async () => {
    const id = await invoice();
    expect(await balance(id)).toBe(10000);
    expect(await pay(id, payment("40"))).toEqual({ ok: true });
    const doc = await stored(id);
    expect(doc.payments).toEqual([{ amount: 4000, date: day("2026-03-10"), reference: "TX-1" }]);
    expect(doc.status).toBe("issued");
    expect(doc).not.toHaveProperty("paidAt");
    expect(doc.updatedAt).toEqual(NOW);
    expect(await balance(id)).toBe(6000);
  });

  it("marks the invoice paid at a zero balance, on the latest payment date", async () => {
    const id = await invoice();
    await pay(id, payment("40", "late", "2026-03-18"));
    expect(await pay(id, payment("60", "early", "2026-03-05"))).toEqual({ ok: true });
    expect(await stored(id)).toMatchObject({ status: "paid", paidAt: day("2026-03-18") });
    expect(await balance(id)).toBeUndefined();
  });

  it.each(["due-soon", "overdue"])("accepts a payment on a %s invoice and keeps that status", async (status) => {
    const id = await invoice({ status });
    expect(await pay(id, payment("1"))).toEqual({ ok: true });
    expect((await stored(id)).status).toBe(status);
  });

  it("uses the stored totals, or those of the rows, without a snapshot", async () => {
    const withTotals = await invoice({ snapshot: undefined, totals: totals(500) });
    expect(await pay(withTotals, payment("5"))).toEqual({ ok: true });
    expect((await stored(withTotals)).status).toBe("paid");
    const lineItems = [{ description: "Work", quantity: 1, unitPrice: 7 }];
    const fromRows = await invoice({ snapshot: null, lineItems });
    expect(await pay(fromRows, payment("7.01"))).toMatchObject({ reason: "over-balance", remaining: 700 });
    expect(await pay(fromRows, payment("7"))).toEqual({ ok: true });
  });

  it("stores a reference that looks like a database expression as text", async () => {
    const id = await invoice();
    await pay(id, payment("1", "$ownerId"));
    expect((await stored(id)).payments[0].reference).toBe("$ownerId");
    expect(await pay(id, payment("1", "$ownerId"))).toEqual({ ok: false, reason: "duplicate" });
  });
});

describe("refusing a payment", () => {
  it("refuses more than the remaining balance, stating it", async () => {
    const id = await invoice();
    await pay(id, payment("40"));
    const before = await stored(id);
    const refused = { ok: false, reason: "over-balance", remaining: 6000, currency: "USD" };
    expect(await pay(id, payment("60.01", "TX-2"))).toEqual(refused);
    expect(await stored(id)).toEqual(before);
  });

  it("states the balance for an amount too large to hold exactly, and stores nothing", async () => {
    const id = await invoice();
    const before = await stored(id);
    expect(await pay(id, payment("99999999999999999"))).toEqual({
      ok: false,
      reason: "invalid",
      errors: { amount: { key: "amountAboveBalance", values: { amount: "$100.00" } } },
    });
    expect(await stored(id)).toEqual(before);
  });

  it("returns field errors and stores nothing", async () => {
    const id = await invoice();
    const before = await stored(id);
    expect(await pay(id, payment("", " "))).toMatchObject({ reason: "invalid", errors: { reference: "referenceRequired" } });
    expect(await stored(id)).toEqual(before);
  });

  it.each([
    ["draft", { status: "draft", snapshot: undefined }, "draft"],
    ["paid", { status: "paid" }, "paid"],
  ])("leaves a %s invoice unchanged, also for invalid fields", async (_name, fields, reason) => {
    const id = await invoice(fields);
    const before = await stored(id);
    expect(await pay(id, payment("10"))).toEqual({ ok: false, reason });
    expect(await pay(id, payment(""))).toEqual({ ok: false, reason });
    expect(await stored(id)).toEqual(before);
    expect(await balance(id)).toBeUndefined();
  });
});

describe("refusing a payment on a missing or changed invoice", () => {
  it("finds nothing for an unknown, malformed or other owner's id", async () => {
    const id = await invoice();
    const before = await stored(id);
    const notFound = { ok: false, reason: "not-found" };
    expect(await pay(id, payment("10"), "u2")).toEqual(notFound);
    expect(await pay(MISSING, payment("10"))).toEqual(notFound);
    expect(await pay("not-an-id", payment("10"))).toEqual(notFound);
    expect(await stored(id)).toEqual(before);
  });

  it.each(["paid", "draft"])("names the %s status the invoice took between the read and the write", async (status) => {
    const id = await invoice();
    const store = createInvoiceStore(db);
    const changed: InvoiceStore = {
      ...store,
      async writePayment(...args) {
        await db.collection("invoices").updateOne({ _id: new ObjectId(id) }, { $set: { status } });
        return store.writePayment(...args);
      },
    };
    expect(await service(changed).recordPayment("u1", id, payment("10"))).toEqual({ ok: false, reason: status });
    expect(await stored(id)).not.toHaveProperty("payments");
  });

  it("finds nothing when the invoice goes between the read and the write", async () => {
    const id = await invoice();
    const store = createInvoiceStore(db);
    const gone: InvoiceStore = {
      ...store,
      async writePayment() {
        await db.collection("invoices").deleteMany({});
        return false;
      },
    };
    expect(await service(gone).recordPayment("u1", id, payment("10"))).toEqual({ ok: false, reason: "not-found" });
  });

  it("writes nothing to another owner's invoice, even with its document", async () => {
    const id = await invoice();
    const store = createInvoiceStore(db);
    const doc = (await store.findOwned(id, "u1"))!;
    const value = { amount: 100, date: day("2026-03-10"), reference: "x" };
    expect(await store.writePayment({ _id: doc._id, ownerId: "u2", total: 10000 }, value, NOW)).toBe(false);
  });
});

describe("duplicate payments", () => {
  it("stores a repeated payment once, also once the invoice is paid", async () => {
    const id = await invoice();
    expect(await pay(id, payment("100"))).toEqual({ ok: true });
    expect(await pay(id, payment("100.00", "  TX-1 "))).toEqual({ ok: false, reason: "duplicate" });
    expect((await stored(id)).payments).toHaveLength(1);
  });

  it.each([
    ["another reference", payment("40", "TX-2")],
    ["another date", payment("40", "TX-1", "2026-03-11")],
    ["another amount", payment("30")],
  ])("stores a payment with %s separately", async (_name, second) => {
    const id = await invoice();
    await pay(id, payment("40"));
    expect(await pay(id, second)).toEqual({ ok: true });
    expect((await stored(id)).payments).toHaveLength(2);
  });
});

describe("concurrent payments", () => {
  it.each(["40", "100"])("stores one of the same %s payment submitted at once", async (amount) => {
    const id = await invoice();
    const results = await Promise.all(Array.from({ length: 5 }, () => pay(id, payment(amount))));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok && result.reason === "duplicate")).toHaveLength(4);
    expect((await stored(id)).payments).toHaveLength(1);
  });

  it("stores only one of two that together exceed the balance, telling the other what is left", async () => {
    const id = await invoice();
    const results = await Promise.all([pay(id, payment("60", "a")), pay(id, payment("70", "b"))]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const [kept] = (await stored(id)).payments;
    expect((await stored(id)).payments).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({ reason: "over-balance", remaining: 10000 - kept.amount });
  });

  it("judges the balance from the stored invoice, not from the one read before", async () => {
    const id = await invoice();
    const store = createInvoiceStore(db);
    const stale = (await store.findOwned(id, "u1"))!;
    await pay(id, payment("60", "a"));
    const value = { amount: 7000, date: day("2026-03-10"), reference: "b" };
    expect(await store.writePayment({ _id: stale._id, ownerId: "u1", total: 10000 }, value, NOW)).toBe(false);
  });
});
