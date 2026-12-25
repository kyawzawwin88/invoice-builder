// @vitest-environment node
import { Collection, MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { totalsOf } from "./status";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const NOW = d("2026-06-01");
const service = () => createInvoiceService(createInvoiceStore(db), async () => true, () => NOW);

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("invoice_balances_test");
});
afterAll(async () => {
  await client.close();
  await server.stop();
});
beforeEach(() => db.collection("invoices").deleteMany({}));

const totalled = (total: number) => ({ subtotal: total, tax: 0, total });
const snapshot = (total: number, currency = "USD", customerId = "c1") => ({ customerId, currency, totals: totalled(total) });
const payment = (amount: number, date: string, reference = "r1") => ({ amount, date: d(date), reference });
const reversed = (amount: number, date: string, reference = "r1") => [
  payment(amount, date, reference),
  { ...payment(-amount, date, reference), reason: "bounced", at: NOW },
];

/** Saved without a snapshot, as before snapshots existed; the driver would store `undefined` as null. */
const unsnapshotted = (extra: Record<string, unknown>) => {
  const doc: Partial<ReturnType<typeof invoice>> = invoice(extra);
  delete doc.snapshot;
  return doc;
};

/** An invoice of user-1's customer c1: issued 1 May, due 30 June, of $100.00 unless told otherwise. */
const invoice = (extra: Record<string, unknown> = {}) => ({
  _id: new ObjectId(),
  ownerId: "user-1",
  customerId: "c1",
  currency: "USD",
  taxRate: null,
  status: "issued",
  createdAt: d("2026-05-01"),
  updatedAt: d("2026-05-01"),
  issuedAt: d("2026-05-01"),
  dueDate: d("2026-06-30"),
  snapshot: snapshot(10000),
  ...extra,
});
const seed = (...docs: Partial<ReturnType<typeof invoice>>[]) => db.collection("invoices").insertMany(docs);
const totals = async (currency = "USD") => totalsOf(await service().listForCustomer("user-1", "c1"), currency);
const usd = (amount: number) => [{ currency: "USD", amount }];

describe("customer balances", () => {
  it("counts what is left of a partially paid invoice, and shows its total beside it", async () => {
    await seed(invoice({ payments: [payment(4000, "2026-05-02")] }));
    expect(await totals()).toEqual({ outstanding: usd(6000), overdue: usd(0) });
    expect(await service().listForCustomer("user-1", "c1")).toMatchObject([{ currency: "USD", total: 10000, balance: 6000 }]);
  });

  it("counts the past-due part as overdue", async () => {
    await seed(
      invoice({ snapshot: snapshot(5000), status: "overdue", dueDate: d("2026-05-15") }),
      invoice({ snapshot: snapshot(3000) }),
    );
    expect(await totals()).toEqual({ outstanding: usd(8000), overdue: usd(5000) });
  });

  it("owes the full balance again after the settling payment is reversed", async () => {
    await seed(invoice({ payments: reversed(10000, "2026-05-02") }));
    expect((await totals()).outstanding).toEqual(usd(10000));
  });

  it("owes nothing for drafts, paid and void invoices", async () => {
    await seed(
      unsnapshotted({ status: "draft", totals: totalled(700) }),
      invoice({ status: "paid" }),
      invoice({ status: "void" }),
    );
    expect(await totals("SGD")).toEqual({ outstanding: [{ currency: "SGD", amount: 0 }], overdue: [{ currency: "SGD", amount: 0 }] });
    expect((await service().listForCustomer("user-1", "c1")).map((row) => row.balance)).toEqual([0, 0, 0]);
  });

  it("keeps the currency and customer an invoice was issued with", async () => {
    await seed(invoice({ currency: "EUR", customerId: "c2", totals: totalled(1), snapshot: snapshot(5000, "JPY", "c1") }));
    expect((await totals()).outstanding).toEqual([{ currency: "JPY", amount: 5000 }]);
    expect(await service().listForCustomer("user-1", "c2")).toEqual([]);
  });

  it("adds 0 for an invoice saved before amounts existed, which stays open", async () => {
    await seed(unsnapshotted({}));
    expect(await service().listForCustomer("user-1", "c1")).toMatchObject([{ status: "issued", total: 0, balance: 0 }]);
  });
});

describe("balances of all customers", () => {
  it("reads the owner's open invoices in one query, grouped by the issued customer", async () => {
    await seed(
      invoice(),
      invoice({ snapshot: snapshot(250) }),
      invoice({ customerId: "other", snapshot: snapshot(500, "EUR", "c2") }),
      unsnapshotted({ customerId: "c3", totals: totalled(70) }),
      invoice({ status: "paid" }),
      invoice({ ownerId: "user-2", snapshot: snapshot(9, "USD", "c9") }),
    );
    const find = vi.spyOn(Collection.prototype, "find");
    const groups = await service().openRowsByCustomer("user-1");
    expect(find).toHaveBeenCalledTimes(1);
    expect(find.mock.calls[0]?.[0]).toEqual({ ownerId: "user-1", status: { $in: ["issued", "due-soon", "overdue"] } });
    find.mockRestore();
    expect([...groups.keys()].sort()).toEqual(["c1", "c2", "c3"]);
    expect(groups.get("c1")?.map((row) => row.balance).sort((a, b) => a - b)).toEqual([250, 10000]);
    expect(groups.get("c2")).toMatchObject([{ currency: "EUR", balance: 500 }]);
    expect(groups.get("c3")).toMatchObject([{ balance: 70 }]);
  });
});

describe("payment insights by the settled rule", () => {
  const paidOn = (paidAt: string) => invoice({ status: "paid", paidAt: d(paidAt) });

  it("does not count an issued invoice with nothing left to pay as open", async () => {
    const overdueSince = { dueDate: d("2026-01-01") };
    await seed(invoice({ ...overdueSince, payments: [payment(10000, "2026-05-02")] }));
    expect(await service().paymentInsights("user-1", "c1")).toEqual({ enough: false, paidCount: 0, latePayer: false });
    expect(await service().latePayerIds("user-1")).toEqual(new Set());
  });

  it("counts a reopened invoice as open", async () => {
    await seed(invoice({ status: "overdue", dueDate: d("2026-01-01"), payments: reversed(10000, "2026-05-02") }));
    expect(await service().paymentInsights("user-1", "c1")).toMatchObject({ latePayer: true });
    expect(await service().latePayerIds("user-1")).toEqual(new Set(["c1"]));
  });

  it("takes the latest unreversed payment, part payments included, as the last payment", async () => {
    await seed(
      paidOn("2026-05-03"),
      paidOn("2026-05-04"),
      paidOn("2026-05-05"),
      invoice({ payments: [payment(50, "2026-05-10", "r0"), payment(100, "2026-05-20"), ...reversed(200, "2026-05-25", "r2")] }),
    );
    expect(await service().paymentInsights("user-1", "c1")).toMatchObject({ paidCount: 3, lastPaidAt: d("2026-05-20") });
  });

  it("falls back to the latest paid date without any payment", async () => {
    await seed(paidOn("2026-05-05"), paidOn("2026-05-03"), paidOn("2026-05-04"));
    expect(await service().paymentInsights("user-1", "c1")).toMatchObject({ lastPaidAt: d("2026-05-05") });
  });
});
