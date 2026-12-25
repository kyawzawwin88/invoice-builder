// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { paymentKeyOf } from "./reversal-rules";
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
  db = client.db(`record_reversal_${(databases += 1)}`);
});

const NOW = new Date("2026-03-20T12:00:00Z");
const day = (text: string) => new Date(`${text}T00:00:00Z`);
const service = (store: InvoiceStore = createInvoiceStore(db)) =>
  createInvoiceService(store, async () => true, () => NOW);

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
    createdAt: day("2026-03-01"),
    updatedAt: day("2026-03-04"),
    issuedAt: day("2026-03-04"),
    dueDate: day("2026-04-03"),
    snapshot: { currency: "USD", totals: { subtotal: 10000, tax: 0, total: 10000 }, lineItems: [] },
    ...fields,
  });
  return insertedId.toHexString();
}

const entry = (amount: number, reference = "TX-1", date = "2026-03-10") => ({ amount, date: day(date), reference });
const pay = (id: string, amount: string, reference = "TX-1", date = "2026-03-10") =>
  service().recordPayment("u1", id, { amount, date, reference });
const reverse = (id: string, payment = entry(4000), reason = "Wrong amount", owner = "u1") =>
  service().reversePayment(owner, id, paymentKeyOf(payment), reason);
const stored = async (id: string) => (await db.collection("invoices").findOne({ _id: new ObjectId(id) }))!;
const detail = async (id: string) => (await service().detail("u1", id))!;

describe("reversing a payment", () => {
  it("adds an opposite entry, leaves the original and raises the balance", async () => {
    const id = await invoice();
    await pay(id, "40");
    expect(await reverse(id, entry(4000), "  Wrong amount ")).toEqual({ ok: true });
    const doc = await stored(id);
    expect(doc.payments).toEqual([entry(4000), { ...entry(-4000), reason: "Wrong amount", at: NOW }]);
    expect(doc.status).toBe("issued");
    expect(doc).not.toHaveProperty("paidAt");
    expect(await detail(id)).toMatchObject({ balanceDue: 10000, paymentStatus: "unpaid" });
    expect((await detail(id)).paymentHistory?.payments.map((row) => row.amount)).toEqual([-4000, 4000]);
  });

  it("opens an invoice the payments had settled, without a paid date", async () => {
    const id = await invoice({ dueDate: day("2026-03-15") });
    await pay(id, "40");
    await pay(id, "60", "TX-2");
    expect(await reverse(id)).toEqual({ ok: true });
    expect(await stored(id)).toMatchObject({ status: "issued" });
    expect(await stored(id)).not.toHaveProperty("paidAt");
    expect(await detail(id)).toMatchObject({ status: "overdue", paymentStatus: "partially-paid", balanceDue: 4000 });
  });

  it.each([
    ["no paid date", undefined],
    ["a paid date", day("2026-03-12")],
  ])("keeps an invoice marked paid without covering payments paid, with %s", async (_name, paidAt) => {
    const id = await invoice({ status: "paid", payments: [entry(4000)], ...(paidAt && { paidAt }) });
    expect(await reverse(id)).toEqual({ ok: true });
    const doc = await stored(id);
    expect(doc.status).toBe("paid");
    expect(doc.paidAt).toEqual(paidAt);
    expect(doc.payments).toHaveLength(2);
  });
});

describe("reversing a payment afterwards", () => {
  it("keeps a due flag that was set on a settled invoice", async () => {
    const id = await invoice({ status: "overdue", payments: [entry(10000)] });
    expect(await reverse(id, entry(10000))).toEqual({ ok: true });
    expect((await stored(id)).status).toBe("overdue");
  });

  it("dates a later settlement from the payments that are not reversed", async () => {
    const id = await invoice();
    await pay(id, "40", "late", "2026-03-18");
    await reverse(id, entry(4000, "late", "2026-03-18"));
    expect(await pay(id, "100", "right", "2026-03-12")).toEqual({ ok: true });
    expect(await stored(id)).toMatchObject({ status: "paid", paidAt: day("2026-03-12") });
  });

  it("refuses the reversed payment submitted again as a duplicate", async () => {
    const id = await invoice();
    await pay(id, "40");
    await reverse(id);
    expect(await pay(id, "40")).toEqual({ ok: false, reason: "duplicate" });
    expect((await detail(id)).balanceDue).toBe(10000);
  });

  it("stores a reason that looks like a database expression as text", async () => {
    const id = await invoice();
    await pay(id, "40", "$ownerId");
    expect(await reverse(id, entry(4000, "$ownerId"), "$status")).toEqual({ ok: true });
    expect((await stored(id)).payments[1]).toMatchObject({ reference: "$ownerId", reason: "$status" });
  });
});

describe("refusing a reversal", () => {
  it.each([
    ["blank", "  ", "reasonRequired"],
    ["too long", "a".repeat(201), { key: "reasonLong", values: { max: 200 } }],
  ])("stores nothing for a %s reason", async (_name, reason, error) => {
    const id = await invoice({ payments: [entry(4000)] });
    const before = await stored(id);
    expect(await reverse(id, entry(4000), reason)).toEqual({ ok: false, reason: "invalid", error });
    expect(await stored(id)).toEqual(before);
  });

  it.each(["a", "a".repeat(200)])("accepts a reason at the limit", async (reason) => {
    const id = await invoice({ payments: [entry(4000)] });
    expect(await reverse(id, entry(4000), reason)).toEqual({ ok: true });
  });

  it("finds nothing for another owner, or an unknown or malformed invoice or payment", async () => {
    const id = await invoice({ payments: [entry(4000)] });
    const before = await stored(id);
    const notFound = { ok: false, reason: "not-found" };
    expect(await reverse(id, entry(4000), "x", "u2")).toEqual(notFound);
    expect(await reverse("0".repeat(24))).toEqual(notFound);
    expect(await reverse("not-an-id")).toEqual(notFound);
    expect(await reverse(id, entry(4001))).toEqual(notFound);
    expect(await reverse(id, entry(-4000))).toEqual(notFound);
    expect(await service().reversePayment("u1", id, '{"$ne":null}', "x")).toEqual(notFound);
    expect(await reverse(await invoice())).toEqual(notFound);
    expect(await stored(id)).toEqual(before);
  });

  it("refuses a second reversal", async () => {
    const id = await invoice({ payments: [entry(4000)] });
    await reverse(id);
    const before = await stored(id);
    expect(await reverse(id, entry(4000), "")).toEqual({ ok: false, reason: "already-reversed" });
    expect(await stored(id)).toEqual(before);
  });
});

describe("the reversal write", () => {
  it("requires the owner, the payment and no reversal of it, whatever was read before", async () => {
    const id = await invoice({ payments: [entry(4000)] });
    const store = createInvoiceStore(db);
    const { _id } = (await store.findOwned(id, "u1"))!;
    const target = { _id, ownerId: "u1", total: 10000 };
    expect(await store.writeReversal({ ...target, ownerId: "u2" }, entry(4000), "x", NOW)).toBe(false);
    expect(await store.writeReversal(target, entry(4000, "other"), "x", NOW)).toBe(false);
    expect(await store.writeReversal(target, entry(4000), "x", NOW)).toBe(true);
    expect(await store.writeReversal(target, entry(4000), "x", NOW)).toBe(false);
    expect((await stored(id)).payments).toHaveLength(2);
  });

  it("stores one of the same reversal submitted at once", async () => {
    const id = await invoice();
    await pay(id, "100");
    const results = await Promise.all(Array.from({ length: 5 }, () => reverse(id, entry(10000))));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok && result.reason === "already-reversed")).toHaveLength(4);
    expect((await stored(id)).payments).toHaveLength(2);
  });

  it("stays consistent when a reversal races a payment", async () => {
    for (let round = 0; round < 10; round += 1) {
      const id = await invoice();
      await pay(id, "40");
      const results = await Promise.all([reverse(id), pay(id, "60", "TX-2")]);
      expect(results).toEqual([{ ok: true }, { ok: true }]);
      const doc = await stored(id);
      expect(doc.status).toBe("issued");
      expect(doc.paidAt ?? null).toBeNull();
      expect((await detail(id)).balanceDue).toBe(4000);
    }
  });
});

describe("the reversal write refusals", () => {
  it.each([
    ["was deleted", { $unset: { payments: "" } }, { ok: false, reason: "not-found" }],
    ["was reversed", { $push: { payments: { ...entry(-4000) } } }, { ok: false, reason: "already-reversed" }],
  ])("says the payment %s between the read and the write", async (_name, change, result) => {
    const id = await invoice({ payments: [entry(4000)] });
    const store = createInvoiceStore(db);
    const changed: InvoiceStore = {
      ...store,
      async writeReversal(...args) {
        await db.collection("invoices").updateOne({}, change as object);
        return store.writeReversal(...args);
      },
    };
    expect(await service(changed).reversePayment("u1", id, paymentKeyOf(entry(4000)), "x")).toEqual(result);
  });

  it.each([
    ["gone", true, { ok: false, reason: "not-found" }],
    ["unchanged", false, null],
  ])("handles a refused write with the invoice %s", async (_name, remove, result) => {
    const id = await invoice({ payments: [entry(4000)] });
    const refused: InvoiceStore = {
      ...createInvoiceStore(db),
      async writeReversal() {
        if (remove) {
          await db.collection("invoices").deleteMany({});
        }
        return false;
      },
    };
    const submitted = service(refused).reversePayment("u1", id, paymentKeyOf(entry(4000)), "x");
    if (result) {
      expect(await submitted).toEqual(result);
    } else {
      await expect(submitted).rejects.toThrow("The payment could not be reversed");
    }
  });
});
