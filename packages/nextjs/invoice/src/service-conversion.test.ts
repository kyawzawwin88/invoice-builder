// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { EMPTY_SETTLEMENT, type SettlementValues } from "./settlement";
import { createInvoiceStore, type InvoiceStore } from "./store";
import { startMongo } from "./test-support";
import { EMPTY_VALUES, type FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const now = () => new Date("2026-03-10T12:00:00Z");
const input: FieldValues = {
  ...EMPTY_VALUES,
  sellerName: "Ada Studio",
  sellerBillingAddress: "9 Quay",
  customerId: "c1",
  currency: "USD",
  billingAddress: "1 Main St",
};
const rows = [{ description: "Design", quantity: "1", unitPrice: "100" }];
const sgd: SettlementValues = { settlementCurrency: "SGD", exchangeRate: "1.34", rateDate: "2026-03-10" };
const frozen = { currency: "SGD", rate: "1.34", rateDate: "2026-03-10", totals: { subtotal: "13400", tax: "0", total: "13400" } };

const service = (store: InvoiceStore = createInvoiceStore(db)) =>
  createInvoiceService(store, async () => true, now, undefined, async () => "Acme");
const where = (id: string) => ({ _id: new ObjectId(id) });
const read = (id: string) => db.collection("invoices").findOne(where(id));
const detail = async (id: string) => (await service().detail("u1", id))!;

async function draft(settlement: SettlementValues = sgd) {
  const created = await service().create("u1", input, rows, [], settlement);
  if (!created.ok) {
    throw new Error("not created");
  }
  return created.id;
}

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("conversion_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("converted amounts", () => {
  it("follow a draft's current totals and rate without being stored", async () => {
    const id = await draft();
    expect((await detail(id)).settlement).toEqual(frozen);
    await service().update("u1", id, input, rows, [], { ...sgd, exchangeRate: "2" });
    expect((await detail(id)).settlement?.totals?.total).toBe("20000");
    expect((await read(id))?.settlement).not.toHaveProperty("totals");
  });

  it("are frozen at issue and returned by every repeated or concurrent call", async () => {
    const id = await draft();
    const results = await Promise.all(Array.from({ length: 4 }, () => service().issue("u1", id)));
    for (const result of [...results, await service().issue("u1", id)]) {
      expect(result).toMatchObject({ ok: true, snapshot: { settlement: frozen } });
    }
    expect((await read(id))?.snapshot.settlement).toEqual(frozen);
  });

  it("freeze a settlement edited between the check and the write", async () => {
    const id = await draft();
    const store = createInvoiceStore(db);
    let edited = false;
    const writeIssue: InvoiceStore["writeIssue"] = async (...args) => {
      if (!edited) {
        edited = true;
        await service().update("u1", id, input, rows, [], { ...sgd, exchangeRate: "2" });
      }
      return store.writeIssue(...args);
    };
    const result = await service({ ...store, writeIssue }).issue("u1", id);
    expect(result).toMatchObject({ snapshot: { settlement: { rate: "2", totals: { total: "20000" } } } });
  });

  it("do not change when the live fields of an issued invoice are written", async () => {
    const id = await draft();
    await service().issue("u1", id);
    const before = await detail(id);
    const settlement = { currency: "EUR", rate: "9", rateDate: "2026-01-01" };
    await db.collection("invoices").updateOne(where(id), { $set: { settlement, currency: "JPY" } });
    expect(await detail(id)).toEqual(before);
    await db.collection("invoices").updateOne(where(id), { $unset: { settlement: "" } });
    expect(await detail(id)).toEqual(before);
  });
});

describe("invoices without frozen amounts", () => {
  it("show an earlier issued invoice's rate with no amounts and write nothing", async () => {
    const id = await draft();
    await service().issue("u1", id);
    await db.collection("invoices").updateOne(where(id), { $unset: { "snapshot.settlement": "" } });
    const before = await read(id);
    expect((await detail(id)).settlement).toEqual({ currency: "SGD", rate: "1.34", rateDate: "2026-03-10" });
    expect(await service().issue("u1", id)).not.toHaveProperty("snapshot.settlement");
    expect(await read(id)).toEqual(before);
  });

  it("are not converted once they leave draft without a snapshot", async () => {
    const id = await draft();
    await service().setStatus("u1", id, "due-soon");
    expect((await detail(id)).settlement).not.toHaveProperty("totals");
  });

  it("have no settlement key without settlement details", async () => {
    const id = await draft(EMPTY_SETTLEMENT);
    expect(await detail(id)).not.toHaveProperty("settlement");
    await service().issue("u1", id);
    expect((await read(id))?.snapshot).not.toHaveProperty("settlement");
    expect(await detail(id)).not.toHaveProperty("settlement");
  });
});
