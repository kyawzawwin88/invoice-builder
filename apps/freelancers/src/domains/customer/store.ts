import { ObjectId, type Db } from "mongodb";
import type { CustomerDetails } from "./validation";

export interface CustomerDoc extends CustomerDetails {
  _id: ObjectId;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

type NewCustomerDoc = Omit<CustomerDoc, "_id">;

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** Every read and write is scoped to the owner, so another user's customer looks missing. */
export function createCustomerStore(db: Db) {
  const customers = db.collection<NewCustomerDoc>("customers");

  return {
    async insert(doc: NewCustomerDoc): Promise<string> {
      const { insertedId } = await customers.insertOne(doc);
      return insertedId.toHexString();
    },

    async findOwned(id: string, ownerId: string): Promise<CustomerDoc | null> {
      if (!OBJECT_ID.test(id)) {
        return null;
      }
      return (await customers.findOne({ _id: new ObjectId(id), ownerId })) as CustomerDoc | null;
    },

    async listOwned(ownerId: string): Promise<CustomerDoc[]> {
      return (await customers.find({ ownerId }).sort({ name: 1 }).toArray()) as CustomerDoc[];
    },

    async updateOwned(
      id: string,
      ownerId: string,
      details: CustomerDetails,
      updatedAt: Date,
    ): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await customers.updateOne(
        { _id: new ObjectId(id), ownerId },
        { $set: { ...details, updatedAt } },
      );
      return result.matchedCount === 1;
    },
  };
}

export type CustomerStore = ReturnType<typeof createCustomerStore>;
