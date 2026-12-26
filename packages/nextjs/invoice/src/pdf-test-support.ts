import { ObjectId, type Db } from "mongodb";
import type { InvoiceDoc } from "./store";

export const OWNER = "owner-1";

/** An issued invoice as stored, with a snapshot, number and dates. */
export function issuedDoc(overrides: Partial<InvoiceDoc> = {}): InvoiceDoc {
  const snapshot = {
    sellerName: "Seller",
    sellerBillingAddress: "1 Road",
    customerId: "c1",
    customerName: "Acme",
    billingAddress: "2 Road",
    currency: "USD",
    paymentTerms: 30,
    taxRate: null,
    lineItems: [{ description: "Work", quantity: 2, unitPrice: 5 }],
    totals: { subtotal: 1000, tax: 0, total: 1000 },
  };
  return {
    _id: new ObjectId(),
    ownerId: OWNER,
    status: "issued",
    customerId: "c1",
    currency: "EUR",
    paymentTerms: 7,
    billingAddress: "edited later",
    number: "INV-1",
    issuedAt: new Date("2026-03-01T00:00:00Z"),
    dueDate: new Date("2026-03-31T00:00:00Z"),
    createdAt: new Date("2026-02-01T00:00:00Z"),
    updatedAt: new Date("2026-03-01T00:00:00Z"),
    snapshot,
    ...overrides,
  } as InvoiceDoc;
}

export async function seed(db: Db, overrides: Partial<InvoiceDoc> = {}): Promise<string> {
  const doc = issuedDoc(overrides);
  await db.collection("invoices").insertOne(doc);
  return doc._id.toHexString();
}
