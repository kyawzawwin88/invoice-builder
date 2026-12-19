import { ObjectId, type Db } from "mongodb";
import type { Contact } from "./contacts";
import type { CustomerDetails } from "./validation";

export interface CustomerDoc extends CustomerDetails {
  _id: ObjectId;
  ownerId: string;
  /** Absent on customers saved before contacts existed: read as none. */
  contacts?: Contact[];
  /** Set while the customer is archived; a missing value means active. */
  archivedAt?: Date;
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

    async insertMany(docs: CustomerDoc[]): Promise<void> {
      await customers.insertMany(docs);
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

    /**
     * Replaces the contacts only if the customer is unchanged since `seenUpdatedAt`, so two
     * overlapping edits cannot silently drop one; false when it changed. `id` came from `findOwned`.
     */
    async setContactsOwned(
      id: string,
      ownerId: string,
      contacts: Contact[],
      seenUpdatedAt: Date,
      updatedAt: Date,
    ): Promise<boolean> {
      const result = await customers.updateOne(
        { _id: new ObjectId(id), ownerId, updatedAt: seenUpdatedAt },
        { $set: { contacts, updatedAt } },
      );
      return result.matchedCount === 1;
    },

    /** Archives with a timestamp, or unarchives with `null`; false when the owner has no such customer. */
    async setArchivedOwned(
      id: string,
      ownerId: string,
      archivedAt: Date | null,
      updatedAt: Date,
    ): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const update = archivedAt
        ? { $set: { archivedAt, updatedAt } }
        : { $set: { updatedAt }, $unset: { archivedAt: "" as const } };
      const result = await customers.updateOne({ _id: new ObjectId(id), ownerId }, update);
      return result.matchedCount === 1;
    },

    async deleteOwned(id: string, ownerId: string): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await customers.deleteOne({ _id: new ObjectId(id), ownerId });
      return result.deletedCount === 1;
    },
  };
}

export type CustomerStore = ReturnType<typeof createCustomerStore>;
