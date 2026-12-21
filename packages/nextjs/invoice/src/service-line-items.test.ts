// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const owns = async () => true;

const input: FieldValues = {
  customerId: "cust-1",
  currency: "SGD",
  paymentTerms: "14",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};

const row = (description: string, quantity: string, unitPrice: string) => ({ description, quantity, unitPrice });

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("invoice_line_items_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

function newService() {
  return createInvoiceService(createInvoiceStore(db), owns);
}

describe("invoice service line item writes", () => {
  it("stores valid rows as numbers, drops blank rows, and reopens them as form text", async () => {
    const service = newService();
    const created = await service.create("li-1", input, [row(" Design ", "2.5", "10"), row("", "", ""), row("Fee", "1", "0")]);
    const id = created.ok ? created.id : "";

    expect(await db.collection("invoices").findOne({ _id: new ObjectId(id) })).toMatchObject({
      lineItems: [
        { description: "Design", quantity: 2.5, unitPrice: 10 },
        { description: "Fee", quantity: 1, unitPrice: 0 },
      ],
    });
    expect(await service.lineItems("li-1", id)).toEqual([row("Design", "2.5", "10"), row("Fee", "1", "0")]);
  });

  it("returns row errors and stores nothing when any row is invalid", async () => {
    const service = newService();
    const before = await db.collection("invoices").countDocuments();
    expect(await service.create("li-2", input, [row("A", "1", "1"), row("", "0", "-1")])).toEqual({
      ok: false,
      errors: {},
      lineItemErrors: {
        1: {
          description: "Description is required",
          quantity: "Enter a quantity greater than 0 with at most 2 decimals",
          unitPrice: "Enter a unit price of 0 or more with at most 2 decimals",
        },
      },
    });
    expect(await db.collection("invoices").countDocuments()).toBe(before);
  });

  it("replaces the stored rows on update and keeps them when an update is invalid", async () => {
    const service = newService();
    const created = await service.create("li-3", input, [row("Old", "1", "1")]);
    const id = created.ok ? created.id : "";

    expect(await service.update("li-3", id, input, [row("New", "3", "4.5")])).toEqual({ ok: true });
    expect(await service.lineItems("li-3", id)).toEqual([row("New", "3", "4.5")]);

    const bad = await service.update("li-3", id, input, [row("New", "abc", "4.5")]);
    expect(bad).toMatchObject({ ok: false, lineItemErrors: { 0: { quantity: expect.any(String) } } });
    expect(await service.lineItems("li-3", id)).toEqual([row("New", "3", "4.5")]);
  });

});

describe("invoice service line item reads", () => {
  it("clears the stored rows when an update submits only blank rows", async () => {
    const service = newService();
    const created = await service.create("li-4", input, [row("A", "1", "1")]);
    const id = created.ok ? created.id : "";
    await service.update("li-4", id, input, [row("", "", "")]);
    expect(await service.lineItems("li-4", id)).toEqual([]);
  });

  it("opens a draft saved before line items existed with no rows", async () => {
    const { insertedId } = await db.collection("invoices").insertOne({
      ownerId: "li-5",
      status: "draft",
      customerId: "cust-1",
      currency: "SGD",
      paymentTerms: 14,
      billingAddress: "x",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(await newService().lineItems("li-5", insertedId.toHexString())).toEqual([]);
  });

  it("reads no rows for another owner's, unknown or malformed ids", async () => {
    const service = newService();
    const created = await service.create("li-6", input, [row("A", "1", "1")]);
    const id = created.ok ? created.id : "";
    expect(await service.lineItems("someone-else", id)).toEqual([]);
    expect(await service.lineItems("li-6", "not-an-id")).toEqual([]);
  });

  it("treats an update of a missing draft with valid rows as not found", async () => {
    expect(await newService().update("li-7", "000000000000000000000000", input, [row("A", "1", "1")])).toEqual({
      ok: false,
      notFound: true,
    });
  });
});
