import { ObjectId, type Collection, type Db } from "mongodb";
import type { StoredLineItem } from "./line-items";
import { createNumberStore, draftEditPipeline } from "./number-store";
import type { InvoiceStatus } from "./status";
import type { InvoiceTotals } from "./totals";
import type { DraftDetails, InvoiceDetails } from "./validation";

type SellerField = "sellerName" | "sellerBillingAddress";

export interface InvoiceDoc extends Omit<InvoiceDetails, SellerField>, Partial<Pick<InvoiceDetails, SellerField>> {
  _id: ObjectId;
  ownerId: string;
  status: InvoiceStatus;
  createdAt: Date;
  updatedAt: Date;
  /** Issue, due and payment dates; absent on invoices saved before they were recorded. */
  issuedAt?: Date | null;
  dueDate?: Date | null;
  paidAt?: Date | null;
  /** Line-item rows; absent on drafts saved before line items existed. */
  lineItems?: StoredLineItem[];
  /** Invoice number; absent until a number is assigned. */
  number?: string | null;
  /** Server-computed amounts in minor units; absent on drafts saved before totals existed. */
  totals?: InvoiceTotals;
  /** Ids of the records chosen for the invoice; absent means none. */
  selectedRecordIds?: string[];
}

/** The fields the payment rule reads from an issued invoice. */
export interface PaymentRecord {
  customerId: string;
  status: InvoiceStatus;
  issuedAt?: Date | null;
  dueDate?: Date | null;
  paidAt?: Date | null;
}

/** One customer's payment records, as grouped by the database. */
export interface CustomerPaymentRecords {
  customerId: string;
  records: Omit<PaymentRecord, "customerId">[];
}

/** Issued invoices only: drafts are not part of anyone's payment behaviour. */
const ISSUED_STATUSES: InvoiceStatus[] = ["due-soon", "overdue", "paid"];

type NewInvoiceDoc = Omit<InvoiceDoc, "_id">;

const OBJECT_ID = /^[0-9a-f]{24}$/i;

type Invoices = Collection<NewInvoiceDoc>;

function invoiceReads(invoices: Invoices) {
  return {
    async findOwned(id: string, ownerId: string): Promise<InvoiceDoc | null> {
      if (!OBJECT_ID.test(id)) {
        return null;
      }
      return (await invoices.findOne({ _id: new ObjectId(id), ownerId })) as InvoiceDoc | null;
    },

    /** Every invoice the owner has, newest created first; another owner's never match. */
    async listOwned(ownerId: string): Promise<InvoiceDoc[]> {
      return (await invoices.find({ ownerId }).sort({ createdAt: -1, _id: -1 }).toArray()) as InvoiceDoc[];
    },

    /** The owner's invoices for one customer, newest first. */
    async listForCustomer(ownerId: string, customerId: string): Promise<InvoiceDoc[]> {
      return (await invoices
        .find({ ownerId, customerId })
        .sort({ createdAt: -1, _id: -1 })
        .toArray()) as InvoiceDoc[];
    },

    /** Every invoice the owner has; another owner's never count. */
    countOwned(ownerId: string): Promise<number> {
      return invoices.countDocuments({ ownerId });
    },

    async existsForCustomer(ownerId: string, customerId: string): Promise<boolean> {
      return (await invoices.countDocuments({ ownerId, customerId }, { limit: 1 })) > 0;
    },

    /** Creation time of the newest invoice per customer, for this owner only. */
    async lastCreatedByCustomer(ownerId: string): Promise<{ customerId: string; createdAt: Date }[]> {
      const groups = await invoices
        .aggregate<{ _id: string; createdAt: Date }>([
          { $match: { ownerId } },
          { $group: { _id: "$customerId", createdAt: { $max: "$createdAt" } } },
        ])
        .toArray();
      return groups.map((group) => ({ customerId: group._id, createdAt: group.createdAt }));
    },
  };
}

function paymentReads(invoices: Invoices) {
  return {
    /** Issued invoices of one of the owner's customers. Another owner's invoices never match. */
    async paymentRecords(ownerId: string, customerId: string): Promise<PaymentRecord[]> {
      return (await invoices
        .find(
          { ownerId, customerId, status: { $in: ISSUED_STATUSES } },
          { projection: { _id: 0, customerId: 1, status: 1, issuedAt: 1, dueDate: 1, paidAt: 1 } },
        )
        .toArray()) as PaymentRecord[];
    },

    /**
     * Every customer's payment records for the owner, grouped by the database in one aggregation:
     * match the owner's issued invoices, keep only the fields the rule reads, group by customer.
     */
    async paymentRecordsByCustomer(ownerId: string): Promise<CustomerPaymentRecords[]> {
      return invoices
        .aggregate<CustomerPaymentRecords>([
          { $match: { ownerId, status: { $in: ISSUED_STATUSES } } },
          {
            $project: {
              _id: 0,
              customerId: 1,
              status: 1,
              issuedAt: { $ifNull: ["$issuedAt", null] },
              dueDate: { $ifNull: ["$dueDate", null] },
              paidAt: { $ifNull: ["$paidAt", null] },
            },
          },
          {
            $group: {
              _id: "$customerId",
              records: { $push: { status: "$status", issuedAt: "$issuedAt", dueDate: "$dueDate", paidAt: "$paidAt" } },
            },
          },
          { $project: { _id: 0, customerId: "$_id", records: 1 } },
        ])
        .toArray();
    },
  };
}

function invoiceWrites(invoices: Invoices) {
  return {
    async insert(doc: NewInvoiceDoc): Promise<string> {
      const { insertedId } = await invoices.insertOne(doc);
      return insertedId.toHexString();
    },

    /**
     * Sets the status. `paidAt` is stamped on the change into paid, kept when already paid, and
     * cleared on any other status. False when the owner has no such invoice.
     */
    async setStatusOwned(id: string, ownerId: string, status: InvoiceStatus, at: Date): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const paidAt =
        status === "paid"
          ? { $cond: [{ $eq: ["$status", "paid"] }, { $ifNull: ["$paidAt", null] }, at] }
          : null;
      const result = await invoices.updateOne({ _id: new ObjectId(id), ownerId }, [
        { $set: { status, paidAt, updatedAt: at } },
      ]);
      return result.matchedCount === 1;
    },

    async updateOwned(
      id: string,
      ownerId: string,
      details: DraftDetails & { totals: InvoiceTotals; selectedRecordIds?: string[] },
      updatedAt: Date,
    ): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await invoices.updateOne({ _id: new ObjectId(id), ownerId }, draftEditPipeline(details, updatedAt));
      return result.matchedCount === 1;
    },
  };
}

/** Every read and write is scoped to the owner, so another user's invoice looks missing. */
export function createInvoiceStore(db: Db) {
  const invoices = db.collection<NewInvoiceDoc>("invoices");
  return { ...createNumberStore(db), ...invoiceReads(invoices), ...paymentReads(invoices), ...invoiceWrites(invoices) };
}

export type InvoiceStore = ReturnType<typeof createInvoiceStore>;
