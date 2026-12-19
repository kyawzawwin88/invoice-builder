import { ObjectId, type Db } from "mongodb";
import type { InvoiceDetails } from "./validation";

export interface InvoiceDoc extends InvoiceDetails {
  _id: ObjectId;
  ownerId: string;
  status: "draft";
  createdAt: Date;
  updatedAt: Date;
}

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
