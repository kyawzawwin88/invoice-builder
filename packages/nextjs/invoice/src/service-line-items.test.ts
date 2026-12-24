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
  sellerName: "",
  sellerBillingAddress: "",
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

describe("invoice service totals", () => {
  const priced = [row("A", "3", "0.10"), row("B", "1", "9.99")];
  const withRate = { ...input, taxRate: "8.25" };

  it("computes and stores totals on create and replaces them on update", async () => {
    const service = newService();
    const created = await service.create("tt-1", withRate, priced);
    const id = created.ok ? created.id : "";
    // 0.30 + 9.99 = 10.29; tax 0.8489 → 0.85
    expect(await service.totals("tt-1", id)).toEqual({ subtotal: 1029, tax: 85, total: 1114 });
    expect(await db.collection("invoices").findOne({ _id: new ObjectId(id) })).toMatchObject({
      totals: { subtotal: 1029, tax: 85, total: 1114 },
    });

    await service.update("tt-1", id, { ...withRate, currency: "JPY" }, priced);
    // 0.30 → 0, 9.99 → 10; tax 0.825 → 1
    expect(await service.totals("tt-1", id)).toEqual({ subtotal: 10, tax: 1, total: 11 });
  });

  it("is all zero without rows or a rate", async () => {
    const service = newService();
    const created = await service.create("tt-2", input, []);
    expect(await service.totals("tt-2", created.ok ? created.id : "")).toEqual({ subtotal: 0, tax: 0, total: 0 });
  });

  it("keeps the stored totals when an update is invalid", async () => {
    const service = newService();
    const created = await service.create("tt-3", input, [row("A", "2", "5")]);
    const id = created.ok ? created.id : "";
    await service.update("tt-3", id, input, [row("A", "bad", "5")]);
    expect(await service.totals("tt-3", id)).toEqual({ subtotal: 1000, tax: 0, total: 1000 });
  });

  it("computes totals for a draft saved before totals existed, with or without rows", async () => {
    const old = {
      ownerId: "tt-4",
      status: "draft",
      customerId: "cust-1",
      currency: "SGD",
      paymentTerms: 14,
      billingAddress: "x",
      taxRate: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const rows = await db.collection("invoices").insertOne({ ...old, lineItems: [{ description: "A", quantity: 2, unitPrice: 5 }] });
    const bare = await db.collection("invoices").insertOne({ ...old });
    const service = newService();
    expect(await service.totals("tt-4", rows.insertedId.toHexString())).toEqual({ subtotal: 1000, tax: 100, total: 1100 });
    expect(await service.totals("tt-4", bare.insertedId.toHexString())).toEqual({ subtotal: 0, tax: 0, total: 0 });
  });

  it("reads nothing for another owner's or malformed ids", async () => {
    const service = newService();
    const created = await service.create("tt-5", input, [row("A", "1", "1")]);
    expect(await service.totals("someone-else", created.ok ? created.id : "")).toBeNull();
    expect(await service.totals("tt-5", "not-an-id")).toBeNull();
  });
});

describe("source marker of a converted line", () => {
  it("is stored and reopened with the draft, and left out of what is shown", async () => {
    const service = newService();
    const marked = { ...row("Converted", "2", "10"), sourceId: "$record" };
    const created = await service.create("li-source", input, [marked]);
    const id = created.ok ? created.id : "";
    await service.update("li-source", id, input, [marked]);

    expect(await service.lineItems("li-source", id)).toEqual([marked]);
    expect((await service.detail("li-source", id))!.lineItems).toEqual([{ description: "Converted", quantity: 2, unitPrice: 10 }]);
  });
});
