import { MongoClient, ObjectId, type Db } from "mongodb";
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
  db = client.db("detail");
  service = createInvoiceService(createInvoiceStore(db), async () => true);
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const createdAt = new Date("2026-03-01T00:00:00Z");

async function insert(extra: Record<string, unknown> = {}): Promise<string> {
  const { insertedId } = await db.collection("invoices").insertOne({
    ownerId: "u1",
    customerId: "c1",
    status: "draft",
    currency: "USD",
    paymentTerms: 30,
    billingAddress: "1 Main St",
    taxRate: 10,
    createdAt,
    updatedAt: createdAt,
    ...extra,
  });
  return insertedId.toHexString();
}

describe("invoice detail", () => {
  it("reads everything the page shows, keeping the stored totals", async () => {
    const dates = { issuedAt: new Date("2026-03-02"), dueDate: new Date("2026-04-01"), paidAt: new Date("2026-03-20") };
    const lineItems = [{ description: "Design", quantity: 1, unitPrice: 50 }];
    const totals = { subtotal: 5000, tax: 500, total: 5500 };
    const id = await insert({ number: "INV-1", lineItems, totals, ...dates });
    expect(await service.detail("u1", id)).toEqual({
      id,
      draft: true,
      voidable: false,
      status: "draft",
      customerId: "c1",
      number: "INV-1",
      currency: "USD",
      paymentTerms: 30,
      billingAddress: "1 Main St",
      taxRate: 10,
      createdAt,
      ...dates,
      lineItems,
      totals,
    });
  });

  it("reads an invoice saved before line items, totals, dates and tax rate existed", async () => {
    const id = await insert({ taxRate: undefined });
    expect(await service.detail("u1", id)).toEqual({
      id,
      draft: true,
      voidable: false,
      status: "draft",
      customerId: "c1",
      currency: "USD",
      paymentTerms: 30,
      billingAddress: "1 Main St",
      taxRate: null,
      createdAt,
      lineItems: [],
      totals: { subtotal: 0, tax: 0, total: 0 },
    });
  });

  it("finds nothing for another owner, an unknown id or a malformed id", async () => {
    const id = await insert();
    expect(await service.detail("u2", id)).toBeNull();
    expect(await service.detail("u1", new ObjectId().toHexString())).toBeNull();
    expect(await service.detail("u1", "not-an-id")).toBeNull();
  });
});
