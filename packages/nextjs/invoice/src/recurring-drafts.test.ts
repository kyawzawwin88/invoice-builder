// @vitest-environment node
import { MongoClient, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const input: FieldValues = {
  sellerName: "",
  sellerBillingAddress: "",
  customerId: "cust-1",
  currency: "USD",
  paymentTerms: "14",
  billingAddress: "1 Main St",
  taxRate: "10",
  language: "",
  reminderSchedule: "",
};
const rows = [{ description: "Hosting", quantity: "1", unitPrice: "10" }];
const source = { seriesId: "s1", period: "2026-03" };

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("recurring_drafts_test");
  await createInvoiceStore(db).ensureIndexes();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const service = (owns = async () => true) => createInvoiceService(createInvoiceStore(db), owns);

describe("createForSeries", () => {
  it("stores one draft when the same series and period are created at once", async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => service().createForSeries("u1", source, input, rows)),
    );
    expect(results.filter((result) => result.ok && result.created)).toHaveLength(1);
    expect(new Set(results.map((result) => result.ok && result.id)).size).toBe(1);
    expect(await db.collection("invoices").countDocuments({ ownerId: "u1" })).toBe(1);
  });

  it("keeps owners and periods apart, and leaves hand-made drafts outside the index", async () => {
    const other = await service().createForSeries("u2", source, input, rows);
    const next = await service().createForSeries("u2", { ...source, period: "2026-04" }, input, rows);
    expect([other, next]).toMatchObject([{ created: true }, { created: true }]);
    expect((await service().create("u2", input, rows)).ok).toBe(true);
    expect((await service().create("u2", input, rows)).ok).toBe(true);
  });

  it("returns the existing draft even when the customer can no longer be drafted for", async () => {
    const first = await service().createForSeries("u3", source, input, rows);
    const again = await service(async () => false).createForSeries("u3", source, input, rows);
    expect(again).toEqual({ ...first, created: false });
  });

  it("applies the draft rules and the ownership check, storing nothing when refused", async () => {
    expect(await service().createForSeries("u4", source, { ...input, billingAddress: "" }, rows)).toMatchObject({
      ok: false,
      errors: { billingAddress: expect.any(String) },
    });
    expect(await service(async () => false).createForSeries("u4", source, input, rows)).toMatchObject({ ok: false });
    expect(await db.collection("invoices").countDocuments({ ownerId: "u4" })).toBe(0);
  });

  it("passes on a failure that is not this series already drafted", async () => {
    const store = createInvoiceStore(db);
    const numbered = { ownerId: "u5", number: "INV-1" };
    await db.collection("invoices").insertOne({ ...numbered });
    await expect(store.insertForSource(numbered, source)).rejects.toThrow("duplicate key");
    // An array `_id` is refused by the database itself, not by an index.
    await expect(store.insertForSource({ ownerId: "u5", _id: [1] } as never, source)).rejects.toThrow("_id");
  });
});
