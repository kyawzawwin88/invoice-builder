import { ObjectId, type Db } from "mongodb";
import type { Contact } from "./contacts";
import type { Note } from "./notes-tags";
import type { CustomerDetails } from "./validation";

export interface CustomerDoc extends CustomerDetails {
  _id: ObjectId;
  ownerId: string;
  /** Absent on customers saved before contacts existed: read as none. */
  contacts?: Contact[];
  /** Internal only; absent on customers saved before notes existed. */
  notes?: Note[];
  /** Internal only; absent on customers saved before tags existed. */
  tags?: string[];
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
  const workspaces = db.collection<{ ownerId: string; plan: string }>("workspaces");

  async function setGuarded(
    id: string,
    ownerId: string,
    fields: Pick<CustomerDoc, "contacts"> | Pick<CustomerDoc, "notes"> | Pick<CustomerDoc, "tags">,
    seenUpdatedAt: Date,
    updatedAt: Date,
  ): Promise<boolean> {
    const result = await customers.updateOne(
      { _id: new ObjectId(id), ownerId, updatedAt: seenUpdatedAt },
      { $set: { ...fields, updatedAt } },
    );
    return result.matchedCount === 1;
  }

  return {
    async insert(doc: NewCustomerDoc): Promise<string> {
      const { insertedId } = await customers.insertOne(doc);
      return insertedId.toHexString();
    },

    async insertMany(docs: CustomerDoc[]): Promise<void> {
      await customers.insertMany(docs);
    },

    /** Customers that are not archived: the ones a plan limit counts. */
    countActive(ownerId: string): Promise<number> {
      return customers.countDocuments({ ownerId, archivedAt: { $exists: false } });
    },

    /** Undoes `insertMany` when a re-count shows the plan limit was passed. */
    async deleteManyOwned(ids: ObjectId[], ownerId: string): Promise<void> {
      await customers.deleteMany({ _id: { $in: ids }, ownerId });
    },

    /** The workspace's plan id; undefined when none was stored, which reads as the default plan. */
    async findPlan(ownerId: string): Promise<string | undefined> {
      return (await workspaces.findOne({ ownerId }))?.plan;
    },

    async setPlan(ownerId: string, plan: string): Promise<void> {
      await workspaces.updateOne({ ownerId }, { $set: { plan } }, { upsert: true });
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
    setContactsOwned(
      id: string,
      ownerId: string,
      contacts: Contact[],
      seenUpdatedAt: Date,
      updatedAt: Date,
    ): Promise<boolean> {
      return setGuarded(id, ownerId, { contacts }, seenUpdatedAt, updatedAt);
    },

    /** Same guard as `setContactsOwned`, for the customer's notes. */
    setNotesOwned(
      id: string,
      ownerId: string,
      notes: Note[],
      seenUpdatedAt: Date,
      updatedAt: Date,
    ): Promise<boolean> {
      return setGuarded(id, ownerId, { notes }, seenUpdatedAt, updatedAt);
    },

    /** Same guard as `setContactsOwned`, for the customer's tags. */
    setTagsOwned(
      id: string,
      ownerId: string,
      tags: string[],
      seenUpdatedAt: Date,
      updatedAt: Date,
    ): Promise<boolean> {
      return setGuarded(id, ownerId, { tags }, seenUpdatedAt, updatedAt);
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
