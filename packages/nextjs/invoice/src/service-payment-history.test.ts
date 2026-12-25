// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService, type InvoiceService } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;
let service: InvoiceService;

beforeAll(async () => {
  server = await startMongo();
  client = await MongoClient.connect(server.getUri());
  db = client.db("payment_history");
  service = createInvoiceService(createInvoiceStore(db), async () => true, () => new Date("2026-03-20T12:00:00Z"));
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const totals = (total: number) => ({ subtotal: total, tax: 0, total });
const payment = (amount: number, reference: string, date = "2026-03-10") => ({ amount, date: day(date), reference });

async function insert(extra: object = {}): Promise<string> {
  const { insertedId } = await db.collection("invoices").insertOne({
    ownerId: "u1",
    customerId: "c1",
    status: "issued",
    currency: "USD",
    paymentTerms: 30,
    billingAddress: "1 Main St",
    taxRate: null,
    createdAt: day("2026-03-01"),
    updatedAt: day("2026-03-01"),
    issuedAt: day("2026-03-02"),
    snapshot: { currency: "USD", totals: totals(10000), lineItems: [] },
    ...extra,
  });
  return insertedId.toHexString();
}

const historyOf = async (id: string) => (await service.detail("u1", id))?.paymentHistory;

describe("payment history of an invoice", () => {
  it("lists newest payment date first, and for one date the last recorded first", async () => {
    const payments = [
      payment(1000, "first", "2026-03-10"),
      payment(2000, "newest", "2026-03-12"),
      payment(500, "second", "2026-03-10"),
      payment(100, "oldest", "2026-03-05"),
    ];
    const history = await historyOf(await insert({ payments }));
    expect(history?.payments.map((p) => p.reference)).toEqual(["newest", "second", "first", "oldest"]);
    expect(history).toMatchObject({ totalPaid: 3600, remaining: 6400, markedPaid: false });
  });

  it("has nothing paid and the full total remaining without payments", async () => {
    expect(await historyOf(await insert())).toEqual({ payments: [], totalPaid: 0, remaining: 10000, markedPaid: false });
  });

  it("keeps the payments of a fully paid invoice, with nothing remaining", async () => {
    const payments = [payment(10000, "TX-1")];
    const id = await insert({ status: "paid", payments });
    expect(await historyOf(id)).toEqual({ payments, totalPaid: 10000, remaining: 0, markedPaid: false });
  });

  it("counts the full total as paid on an invoice marked paid without payments", async () => {
    const id = await insert({ status: "paid" });
    expect(await historyOf(id)).toEqual({ payments: [], totalPaid: 10000, remaining: 0, markedPaid: true });
  });

  it("includes a payment as soon as it is recorded", async () => {
    const id = await insert({ payments: [payment(1000, "TX-1", "2026-03-05")] });
    const recorded = { amount: "40", date: "2026-03-10", reference: "TX-2" };
    expect(await service.recordPayment("u1", id, recorded)).toEqual({ ok: true });
    const history = await historyOf(id);
    expect(history?.payments.map((p) => p.reference)).toEqual(["TX-2", "TX-1"]);
    expect(history).toMatchObject({ totalPaid: 5000, remaining: 5000 });
  });

  it("is absent on a draft and on a void invoice", async () => {
    expect(await historyOf(await insert({ status: "draft" }))).toBeUndefined();
    const voided = { reason: "Sent by mistake", by: "u1", at: day("2026-03-12") };
    expect(await historyOf(await insert({ status: "void", voided }))).toBeUndefined();
  });
});
