// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { EMPTY_SETTLEMENT, type SettlementValues } from "./settlement";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import { EMPTY_VALUES, type FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const now = () => new Date("2026-03-10T12:00:00Z");
const input: FieldValues = { ...EMPTY_VALUES, customerId: "c1", currency: "USD", billingAddress: "1 Main St" };
const full: SettlementValues = { settlementCurrency: "SGD", exchangeRate: "1.34567891", rateDate: "2026-03-10" };
const stored = { currency: "SGD", rate: "1.34567891", rateDate: "2026-03-10" };

const service = () => createInvoiceService(createInvoiceStore(db), async () => true, now);
const read = (id: string) => db.collection("invoices").findOne({ _id: new ObjectId(id) });

async function draft(settlement?: SettlementValues) {
  const created = await service().create("u1", input, [], [], settlement);
  if (!created.ok) {
    throw new Error("not created");
  }
  return created.id;
}

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("settlement_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

describe("settlement on a draft", () => {
  it("is stored exactly and shown to the edit and invoice pages", async () => {
    const id = await draft(full);
    expect((await read(id))?.settlement).toEqual(stored);
    expect(await service().settlementValues("u1", id)).toEqual(full);
    const totals = { subtotal: "0", tax: "0", total: "0" };
    expect((await service().detail("u1", id))?.settlement).toEqual({ ...stored, totals });
  });

  it("is not stored when all three are empty", async () => {
    const id = await draft(EMPTY_SETTLEMENT);
    expect(await read(id)).not.toHaveProperty("settlement");
    expect(await service().detail("u1", id)).not.toHaveProperty("settlement");
  });

  it("is replaced, then removed when all three are cleared", async () => {
    const id = await draft(full);
    await service().update("u1", id, input, [], [], { ...full, exchangeRate: "2" });
    expect((await read(id))?.settlement).toEqual({ ...stored, rate: "2" });
    expect(await service().update("u1", id, input, [], [], EMPTY_SETTLEMENT)).toEqual({ ok: true });
    const doc = await read(id);
    expect(doc).not.toHaveProperty("settlement");
    expect(doc).toMatchObject({ taxRate: null, language: null });
  });

  it("is left alone by a save that submits none", async () => {
    const id = await draft(full);
    await service().update("u1", id, input);
    expect((await read(id))?.settlement).toEqual(stored);
  });

  it("is stored as none on a created draft that submits none", async () => {
    expect(await read(await draft())).not.toHaveProperty("settlement");
  });

  it("is not another owner's to read", async () => {
    expect(await service().settlementValues("u2", await draft(full))).toEqual(EMPTY_SETTLEMENT);
  });
});

describe("a refused settlement", () => {
  it("saves nothing and shows its errors beside the other fields' errors", async () => {
    const before = await db.collection("invoices").countDocuments();
    const bad = { ...full, exchangeRate: "0" };
    expect(await service().create("u1", input, [], [], bad)).toMatchObject({ ok: false, errors: { exchangeRate: expect.any(String) }, lineItemErrors: {} });
    const both = await service().create("u1", { ...input, billingAddress: "" }, [], [], bad);
    expect(Object.keys(both.ok ? {} : both.errors)).toEqual(["billingAddress", "exchangeRate"]);
    expect(await db.collection("invoices").countDocuments()).toBe(before);
  });

  it("leaves the edited draft as it was", async () => {
    const id = await draft(full);
    const before = await read(id);
    const result = await service().update("u1", id, { ...input, currency: "SGD" }, [], [], full);
    expect(result).toMatchObject({ ok: false, errors: { settlementCurrency: expect.any(String) } });
    expect(await read(id)).toEqual(before);
  });
});
