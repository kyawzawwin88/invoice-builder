// @vitest-environment node
import { Collection, MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const NOW = new Date("2026-06-01T00:00:00Z");
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const service = () => createInvoiceService(createInvoiceStore(db), async () => true, () => NOW);

interface Seed {
  ownerId?: string;
  customerId?: string;
  status: string;
  issuedAt?: Date | null;
  dueDate?: Date | null;
  paidAt?: Date | null;
}

function seed(rows: Seed[]) {
  return db.collection("invoices").insertMany(
    rows.map((row) => ({ ownerId: "user-1", customerId: "c1", createdAt: NOW, updatedAt: NOW, ...row })),
  );
}

/** Issued 1 Jan, due 31 Jan. */
const paid = (paidAt: string, extra: Partial<Seed> = {}): Seed => ({
  status: "paid",
  issuedAt: d("2026-01-01"),
  dueDate: d("2026-01-31"),
  paidAt: d(paidAt),
  ...extra,
});

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("invoice_insights_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(() => db.collection("invoices").deleteMany({}));

describe("payment insights", () => {
  it("computes a customer's metrics from paid invoices", async () => {
    await seed([paid("2026-01-11"), paid("2026-01-21"), paid("2026-03-02")]);
    expect(await service().paymentInsights("user-1", "c1")).toEqual({
      enough: true,
      paidCount: 3,
      averageDaysToPay: (10 + 20 + 60) / 3,
      onTimeRate: 2 / 3,
      lateCount: 1,
      lastPaidAt: new Date("2026-03-02T00:00:00Z"),
      latePayer: false,
    });
  });

  it("ignores drafts, other owners, other customers and paid invoices missing a date", async () => {
    await seed([
      paid("2026-01-11"),
      paid("2026-01-11", { status: "draft" }),
      paid("2026-01-11", { ownerId: "user-2" }),
      paid("2026-01-11", { customerId: "c2" }),
      paid("2026-01-11", { paidAt: null }),
      paid("2026-01-11", { issuedAt: null }),
      paid("2026-01-11", { dueDate: null }),
      { status: "paid" },
    ]);
    expect(await service().paymentInsights("user-1", "c1")).toEqual({
      enough: false,
      paidCount: 1,
      latePayer: false,
    });
  });

  it("flags an open invoice more than 30 days past due and ignores open ones without a due date", async () => {
    await seed([
      { status: "overdue", dueDate: d("2026-04-30") },
      { status: "due-soon" },
    ]);
    expect(await service().paymentInsights("user-1", "c1")).toMatchObject({ latePayer: true });
  });

  it("lists late payers for the owner in one pass, per customer", async () => {
    await seed([
      { customerId: "late-open", status: "overdue", dueDate: d("2026-04-01") },
      ...[0, 1, 2].map(() => paid("2026-03-01", { customerId: "late-rate" })),
      ...[0, 1, 2].map(() => paid("2026-01-20", { customerId: "good" })),
      { customerId: "fresh", status: "overdue", dueDate: d("2026-05-25") },
      { ownerId: "user-2", customerId: "other", status: "overdue", dueDate: d("2026-01-01") },
    ]);
    expect([...(await service().latePayerIds("user-1"))].sort()).toEqual(["late-open", "late-rate"]);
  });
});

describe("payment records aggregation", () => {
  it("groups the owner's issued invoices by customer in one database aggregation", async () => {
    await seed([
      paid("2026-01-11", { customerId: "a" }),
      { customerId: "a", status: "overdue" },
      { customerId: "b", status: "due-soon", dueDate: d("2026-07-01") },
      { customerId: "b", status: "draft" },
      { ownerId: "user-2", customerId: "c", status: "paid" },
    ]);
    const store = createInvoiceStore(db);
    const aggregate = vi.spyOn(Collection.prototype, "aggregate");
    const find = vi.spyOn(Collection.prototype, "find");
    const groups = await store.paymentRecordsByCustomer("user-1");
    expect(aggregate).toHaveBeenCalledTimes(1);
    expect(find).not.toHaveBeenCalled();
    const [pipeline] = aggregate.mock.calls[0] as unknown as [Record<string, unknown>[]];
    expect(pipeline[0]).toEqual({ $match: { ownerId: "user-1", status: { $in: ["issued", "due-soon", "overdue", "paid"] } } });
    expect(pipeline.map((stage) => Object.keys(stage)[0])).toEqual(["$match", "$project", "$group", "$project"]);
    aggregate.mockRestore();
    find.mockRestore();

    const byCustomer = new Map(groups.map((group) => [group.customerId, group.records]));
    expect([...byCustomer.keys()].sort()).toEqual(["a", "b"]);
    expect(byCustomer.get("a")).toHaveLength(2);
    expect(byCustomer.get("a")).toContainEqual({ status: "overdue", issuedAt: null, dueDate: null, paidAt: null });
    expect(byCustomer.get("b")).toEqual([
      { status: "due-soon", issuedAt: null, dueDate: d("2026-07-01"), paidAt: null },
    ]);
  });

  it("returns nothing for an owner without issued invoices", async () => {
    expect(await createInvoiceStore(db).paymentRecordsByCustomer("nobody")).toEqual([]);
  });
});

describe("setStatus", () => {
  const find = (id: string) => db.collection("invoices").findOne({ _id: new ObjectId(id) });

  it("stamps paidAt on the change into paid, keeps it while paid, clears it when leaving paid", async () => {
    const [{ insertedIds }] = await Promise.all([seed([{ status: "overdue" }])]);
    const id = insertedIds[0].toHexString();
    const first = createInvoiceService(createInvoiceStore(db), async () => true, () => d("2026-02-01"));
    const later = createInvoiceService(createInvoiceStore(db), async () => true, () => d("2026-02-09"));

    expect(await first.setStatus("user-1", id, "paid")).toBe(true);
    expect(await find(id)).toMatchObject({ status: "paid", paidAt: d("2026-02-01") });
    expect(await later.setStatus("user-1", id, "paid")).toBe(true);
    expect(await find(id)).toMatchObject({ paidAt: d("2026-02-01"), updatedAt: d("2026-02-09") });
    expect(await later.setStatus("user-1", id, "overdue")).toBe(true);
    expect(await find(id)).toMatchObject({ status: "overdue", paidAt: null });
  });

  it("keeps a missing payment date missing for an invoice that was already paid", async () => {
    const { insertedIds } = await seed([{ status: "paid" }]);
    const id = insertedIds[0].toHexString();
    await service().setStatus("user-1", id, "paid");
    expect((await find(id))?.paidAt).toBeNull();
  });

  it("does not touch another owner's, unknown or malformed ids", async () => {
    const { insertedIds } = await seed([{ status: "overdue" }]);
    const id = insertedIds[0].toHexString();
    expect(await service().setStatus("user-2", id, "paid")).toBe(false);
    expect(await service().setStatus("user-1", "0".repeat(24), "paid")).toBe(false);
    expect(await service().setStatus("user-1", "nope", "paid")).toBe(false);
    expect(await find(id)).toMatchObject({ status: "overdue" });
  });
});
