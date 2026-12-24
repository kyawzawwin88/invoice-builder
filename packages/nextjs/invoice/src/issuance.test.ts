// @vitest-environment node
import { MongoClient, ObjectId, type Db } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { issuesOf } from "./issuance";
import { createInvoiceService } from "./service";
import { createInvoiceStore } from "./store";
import { startMongo } from "./test-support";
import type { FieldValues } from "./validation";

let server: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
  db = client.db("issuance_test");
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

const ready: FieldValues = {
  sellerName: "Ada Studio",
  sellerBillingAddress: "9 Quay\nCork",
  customerId: "c1",
  currency: "EUR",
  paymentTerms: "14",
  billingAddress: "1 Main St",
  taxRate: "",
  language: "",
  reminderSchedule: "",
};
const rows = [{ description: "Design", quantity: "1", unitPrice: "10" }];
const service = (owns = true) => createInvoiceService(createInvoiceStore(db), async () => owns);

/** A stored document written as it is, bypassing the save rules. */
async function stored(change: Record<string, unknown> = {}) {
  const { insertedId } = await db.collection("invoices").insertOne({
    ownerId: "u1",
    status: "draft",
    customerId: "c1",
    currency: "EUR",
    paymentTerms: 14,
    billingAddress: "1 Main St",
    sellerName: "Ada Studio",
    sellerBillingAddress: "9 Quay",
    lineItems: [{ description: "Design", quantity: 1, unitPrice: 10 }],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...change,
  });
  return insertedId.toHexString();
}

async function save(values: FieldValues, lineItems = rows) {
  const result = await service().create("u1", values, lineItems);
  return result.ok ? result.id : "";
}

describe("issuanceCheck", () => {
  it("succeeds for a complete draft and changes nothing", async () => {
    const id = await save(ready);
    const before = await db.collection("invoices").findOne({ _id: new ObjectId(id) });
    expect(await service().issuanceCheck("u1", id)).toEqual({ ok: true });
    expect(await db.collection("invoices").findOne({ _id: new ObjectId(id) })).toEqual(before);
  });

  it("returns every failure at once for a draft saved without seller or rows", async () => {
    const id = await stored({ sellerName: undefined, sellerBillingAddress: "  ", billingAddress: " \n ", lineItems: undefined });
    expect(await service(false).issuanceCheck("u1", id)).toEqual({
      ok: false,
      reason: "incomplete",
      errors: {
        sellerName: "Seller name is required",
        sellerBillingAddress: "Seller billing address is required",
        billingAddress: "Billing address is required",
        customerId: "Choose one of your customers",
        lineItems: "Add at least one line item",
      },
      lineItemErrors: {},
    });
  });

  it("reports row errors by stored row, and a blank customer as not chosen", async () => {
    const id = await stored({
      customerId: "  ",
      lineItems: [
        { description: "Ok", quantity: 1, unitPrice: 1 },
        { description: " ", quantity: 0, unitPrice: 1 },
      ],
    });
    expect(await service().issuanceCheck("u1", id)).toMatchObject({
      errors: { customerId: "Choose a customer" },
      lineItemErrors: { 1: { description: "Description is required", quantity: expect.any(String) } },
    });
  });

  it("applies the draft rules to stored seller text that is too long", async () => {
    const id = await stored({ sellerName: "a".repeat(201) });
    expect(await service().issuanceCheck("u1", id)).toMatchObject({
      errors: { sellerName: "Seller name must be at most 200 characters" },
    });
  });

  it("is not found for another owner, an unknown id and a malformed id", async () => {
    const id = await save(ready);
    const notFound = { ok: false, reason: "not-found" };
    expect(await service().issuanceCheck("u2", id)).toEqual(notFound);
    expect(await service().issuanceCheck("u1", new ObjectId().toHexString())).toEqual(notFound);
    expect(await service().issuanceCheck("u1", "nope")).toEqual(notFound);
  });

  it("does not report a non-draft as ready, and lists no errors for it", async () => {
    const check = await service().issuanceCheck("u1", await stored({ status: "paid" }));
    expect(check).toEqual({ ok: false, reason: "not-draft" });
    expect(issuesOf(check)).toBeUndefined();
  });
});

describe("drafts saved before seller details existed", () => {
  it("opens with empty seller fields, saves unchanged and stores the seller once given", async () => {
    const id = await stored({ sellerName: undefined, sellerBillingAddress: undefined });
    const values = await service().get("u1", id);
    expect(values).toMatchObject({ sellerName: "", sellerBillingAddress: "" });
    expect(await service().update("u1", id, values!, rows)).toEqual({ ok: true });
    await service().update("u1", id, { ...values!, sellerName: "  Ada  ", sellerBillingAddress: "9 Quay" }, rows);
    expect(await service().detail("u1", id)).toMatchObject({ sellerName: "Ada", sellerBillingAddress: "9 Quay" });
    expect(await service().detail("u1", await stored({ sellerName: undefined }))).not.toHaveProperty("sellerName");
  });
});

describe("issuance after an update", () => {
  it("reflects the newly stored draft", async () => {
    const id = await save({ ...ready, sellerName: " ", sellerBillingAddress: "" });
    expect(issuesOf(await service().issuanceCheck("u1", id))?.errors).toEqual({
      sellerName: "Seller name is required",
      sellerBillingAddress: "Seller billing address is required",
    });
    await service().update("u1", id, { ...ready, sellerBillingAddress: "" }, rows);
    expect(issuesOf(await service().issuanceCheck("u1", id))?.errors).toEqual({
      sellerBillingAddress: "Seller billing address is required",
    });
  });
});
