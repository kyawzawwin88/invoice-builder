import { ObjectId, type Db } from "mongodb";
import type { InvoiceStatus } from "./status";
import type { InvoiceDetails } from "./validation";

export interface InvoiceDoc extends InvoiceDetails {
  _id: ObjectId;
  ownerId: string;
  status: InvoiceStatus;
  createdAt: Date;
  updatedAt: Date;
  /** Issue, due and payment dates; absent on invoices saved before they were recorded. */
  issuedAt?: Date | null;
  dueDate?: Date | null;
  paidAt?: Date | null;
}

/** The fields the payment rule reads from an issued invoice. */
export interface PaymentRecord {
  customerId: string;
  status: InvoiceStatus;
  issuedAt?: Date | null;
  dueDate?: Date | null;
  paidAt?: Date | null;
}

/** Issued invoices only: drafts are not part of anyone's payment behaviour. */
const ISSUED_STATUSES: InvoiceStatus[] = ["due-soon", "overdue", "paid"];

type NewInvoiceDoc = Omit<InvoiceDoc, "_id">;

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** Every read and write is scoped to the owner, so another user's invoice looks missing. */
export function createInvoiceStore(db: Db) {
  const invoices = db.collection<NewInvoiceDoc>("invoices");

  return {
    async insert(doc: NewInvoiceDoc): Promise<string> {
      const { insertedId } = await invoices.insertOne(doc);
      return insertedId.toHexString();
    },

    async findOwned(id: string, ownerId: string): Promise<InvoiceDoc | null> {
      if (!OBJECT_ID.test(id)) {
        return null;
      }
      return (await invoices.findOne({ _id: new ObjectId(id), ownerId })) as InvoiceDoc | null;
    },

    /** The owner's invoices for one customer, newest first. */
    async listForCustomer(ownerId: string, customerId: string): Promise<InvoiceDoc[]> {
      return (await invoices
        .find({ ownerId, customerId })
        .sort({ createdAt: -1, _id: -1 })
        .toArray()) as InvoiceDoc[];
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

    /**
     * Issued invoices of the owner, for one customer or (without `customerId`) all of them, in a
     * single query. Another owner's invoices never match.
     */
    async paymentRecords(ownerId: string, customerId?: string): Promise<PaymentRecord[]> {
      const filter = { ownerId, status: { $in: ISSUED_STATUSES }, ...(customerId ? { customerId } : {}) };
      return (await invoices
        .find(filter, { projection: { _id: 0, customerId: 1, status: 1, issuedAt: 1, dueDate: 1, paidAt: 1 } })
        .toArray()) as PaymentRecord[];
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
      details: InvoiceDetails,
      updatedAt: Date,
    ): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await invoices.updateOne(
        { _id: new ObjectId(id), ownerId },
        { $set: { ...details, updatedAt } },
      );
      return result.matchedCount === 1;
    },
  };
}

export type InvoiceStore = ReturnType<typeof createInvoiceStore>;
