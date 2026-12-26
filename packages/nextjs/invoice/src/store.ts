import { ObjectId, type Collection, type Db } from "mongodb";
import type { ConvertedSettlement } from "./conversion";
import { createIssueStore, DRAFT } from "./issue-store";
import type { StoredLineItem } from "./line-items";
import { createNumberStore, draftEditPipeline } from "./number-store";
import { createPaymentStore, type PaymentEntry } from "./payment-store";
import { createRecurringStore, type RecurringSource } from "./recurring-store";
import { createReversalStore } from "./reversal-store";
import type { Settlement } from "./settlement";
import { OPEN_STATUSES, type InvoiceStatus } from "./status";
import type { InvoiceTotals } from "./totals";
import type { DraftDetails, InvoiceDetails } from "./validation";
import { createVoidStore, type VoidRecord } from "./void-store";

type SellerField = "sellerName" | "sellerBillingAddress";

/** What was issued. It is written once, and pages show it instead of the draft fields and the live customer. */
export interface IssuedSnapshot {
  sellerName: string;
  sellerBillingAddress: string;
  customerId: string;
  customerName: string;
  billingAddress: string;
  currency: string;
  /** Days net. */
  paymentTerms: number;
  taxRate: number | null;
  lineItems: StoredLineItem[];
  totals: InvoiceTotals;
  /** Absent when settled in the invoice currency, and on invoices issued before amounts were frozen. */
  settlement?: ConvertedSettlement;
}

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
  /** What was issued; absent on drafts and on invoices issued before snapshots. */
  snapshot?: IssuedSnapshot;
  /** Manual payments recorded against the issued invoice, and their reversals; absent means none. */
  payments?: PaymentEntry[];
  /** Present once the invoice is voided. */
  voided?: VoidRecord;
  /** Sources this issued invoice holds, so that no other invoice bills them; gone once void. */
  billedSourceIds?: string[];
  /** What the invoice is settled in, when not its own currency. */
  settlement?: Settlement;
  /** Present on a draft generated from a recurring series. */
  recurringSource?: RecurringSource;
}

/** The fields the payment rule reads from an issued invoice. */
export interface PaymentRecord extends Pick<InvoiceDoc, "totals" | "lineItems" | "payments" | "snapshot" | "currency" | "taxRate"> {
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
const ISSUED_STATUSES: InvoiceStatus[] = ["issued", "due-soon", "overdue", "paid"];

/** What deciding whether an invoice is settled, and when it was last paid, reads besides its dates. */
const OWED_FIELDS = ["totals", "lineItems", "payments", "currency", "taxRate", "snapshot"] as const;
const owedFields = <Value>(value: (field: string) => Value) =>
  Object.fromEntries(OWED_FIELDS.map((field) => [field, value(field)]));

type NewInvoiceDoc = Omit<InvoiceDoc, "_id">;

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** `DRAFT` for a document already read, to say why a write was or would be refused. */
export const isDraft = ({ status, snapshot }: InvoiceDoc) => status === "draft" && snapshot === undefined;

type Invoices = Collection<NewInvoiceDoc>;

/** An issued invoice belongs to the customer on its snapshot, any other to its live field. */
const forCustomer = (customerId: string) => ({
  $or: [{ "snapshot.customerId": customerId }, { snapshot: { $exists: false }, customerId }],
});
const CUSTOMER_ID = { $ifNull: ["$snapshot.customerId", "$customerId"] };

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
        .find({ ownerId, ...forCustomer(customerId) })
        .sort({ createdAt: -1, _id: -1 })
        .toArray()) as InvoiceDoc[];
    },

    /** The owner's invoices that are not yet stored as draft, paid or void, for all customers at once. */
    async listOpen(ownerId: string): Promise<InvoiceDoc[]> {
      return (await invoices.find({ ownerId, status: { $in: [...OPEN_STATUSES] } }).toArray()) as InvoiceDoc[];
    },

    /** Every invoice the owner has; another owner's never count. */
    countOwned(ownerId: string): Promise<number> {
      return invoices.countDocuments({ ownerId });
    },

    async existsForCustomer(ownerId: string, customerId: string): Promise<boolean> {
      // Either id keeps the customer: the live one is still on the draft fields.
      const either = [{ customerId }, { "snapshot.customerId": customerId }];
      return (await invoices.countDocuments({ ownerId, $or: either }, { limit: 1 })) > 0;
    },

    /** Creation time of the newest invoice per customer, for this owner only. */
    async lastCreatedByCustomer(ownerId: string): Promise<{ customerId: string; createdAt: Date }[]> {
      const groups = await invoices
        .aggregate<{ _id: string; createdAt: Date }>([
          { $match: { ownerId } },
          { $group: { _id: CUSTOMER_ID, createdAt: { $max: "$createdAt" } } },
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
          { ownerId, ...forCustomer(customerId), status: { $in: ISSUED_STATUSES } },
          { projection: { _id: 0, customerId: CUSTOMER_ID, status: 1, issuedAt: 1, dueDate: 1, paidAt: 1, ...owedFields(() => 1) } },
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
              customerId: CUSTOMER_ID,
              status: 1,
              issuedAt: { $ifNull: ["$issuedAt", null] },
              dueDate: { $ifNull: ["$dueDate", null] },
              paidAt: { $ifNull: ["$paidAt", null] },
              ...owedFields(() => 1),
            },
          },
          {
            $group: {
              _id: "$customerId",
              records: {
                $push: { status: "$status", issuedAt: "$issuedAt", dueDate: "$dueDate", paidAt: "$paidAt", ...owedFields((field) => `$${field}`) },
              },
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
     * cleared on any other status. False when the owner has no such invoice. A void invoice is
     * final and only `writeVoid` makes one, so neither is written here. A never-issued draft with
     * sourced lines leaves draft only by issuing, which is what claims the sources.
     */
    async setStatusOwned(id: string, ownerId: string, status: InvoiceStatus, at: Date): Promise<boolean> {
      if (!OBJECT_ID.test(id) || status === "void") {
        return false;
      }
      const paidAt =
        status === "paid"
          ? { $cond: [{ $eq: ["$status", "paid"] }, { $ifNull: ["$paidAt", null] }, at] }
          : null;
      const unclaimed = { ...DRAFT, "lineItems.sourceId": { $exists: true } };
      const filter = { _id: new ObjectId(id), ownerId, status: { $ne: "void" as const }, ...(status !== "draft" && { $nor: [unclaimed] }) };
      const result = await invoices.updateOne(filter, [{ $set: { status, paidAt, updatedAt: at } }]);
      return result.matchedCount === 1;
    },

    /** Writes nothing and returns false unless the owner's invoice is still a draft. */
    async updateOwned(
      id: string,
      ownerId: string,
      /** A null `settlement` removes the stored one; an absent one leaves it. */
      details: DraftDetails & { totals: InvoiceTotals; selectedRecordIds?: string[]; settlement?: Settlement | null },
      updatedAt: Date,
    ): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const filter = { _id: new ObjectId(id), ownerId, ...DRAFT };
      const result = await invoices.updateOne(filter, draftEditPipeline(details, updatedAt));
      return result.matchedCount === 1;
    },

    /** Removes the owner's invoice only while it is a draft. False, with nothing removed, otherwise. */
    async deleteOwned(id: string, ownerId: string): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await invoices.deleteOne({ _id: new ObjectId(id), ownerId, ...DRAFT });
      return result.deletedCount === 1;
    },
  };
}

/** Every read and write is scoped to the owner, so another user's invoice looks missing. */
export function createInvoiceStore(db: Db) {
  const invoices = db.collection<NewInvoiceDoc>("invoices");
  return { ...createNumberStore(db), ...createRecurringStore(db), ...invoiceReads(invoices), ...paymentReads(invoices), ...createPaymentStore(db), ...createReversalStore(db), ...createVoidStore(db), ...invoiceWrites(invoices), ...createIssueStore(db) };
}

export type InvoiceStore = ReturnType<typeof createInvoiceStore>;
