import { ObjectId, type Db } from "mongodb";
import { createActiveCounter } from "./active-counter";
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
  const active = createActiveCounter(db, (ownerId) =>
    customers.countDocuments({ ownerId, archivedAt: { $exists: false } }),
  );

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
    /** `doc._id` is chosen by the caller, so a write whose acknowledgment was lost can be looked up. */
    async insert(doc: CustomerDoc): Promise<string> {
      const { insertedId } = await customers.insertOne(doc);
      return insertedId.toHexString();
    },

    async insertMany(docs: CustomerDoc[]): Promise<void> {
      await customers.insertMany(docs);
    },

    /**
     * Active (non-archived) customers, which a plan limit counts. Read from the workspace's
     * counter, which is built from the customers on first use.
     */
    countActive: active.count,

    /** Takes `slots` active slots when that stays within `limit`; false, with nothing taken, when not. */
    reserveActive: active.reserve,

    /** Gives back slots taken by `reserveActive` and not used. */
    releaseActive: active.release,

    /** How many of these customers are stored: tells a failed insert how much it wrote. */
    countStored(ids: ObjectId[]): Promise<number> {
      return customers.countDocuments({ _id: { $in: ids } });
    },

    /** Whether the owner's customer exists and is not archived: tells a failed unarchive whether it landed. */
    async isActive(id: string, ownerId: string): Promise<boolean> {
      return (await customers.countDocuments({ _id: new ObjectId(id), ownerId, archivedAt: { $exists: false } })) === 1;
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

    /**
     * Archives, freeing an active slot only when this call changed it; false when the owner has no
     * such customer. The counter is built first, so a request that builds it concurrently counts
     * this customer as active and this call's release is not lost.
     */
    async archiveOwned(id: string, ownerId: string, at: Date): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const _id = new ObjectId(id);
      await active.count(ownerId);
      const archived = await customers.updateOne(
        { _id, ownerId, archivedAt: { $exists: false } },
        { $set: { archivedAt: at, updatedAt: at } },
      );
      if (archived.modifiedCount === 1) {
        await active.release(ownerId, 1);
        return true;
      }
      return (await customers.countDocuments({ _id, ownerId })) === 1;
    },

    /**
     * Unarchives only a customer that is archived, and says whether it did. It does not take a
     * slot: the caller holds one through `reserveActive` first.
     */
    async unarchiveOwned(id: string, ownerId: string, updatedAt: Date): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      const result = await customers.updateOne(
        { _id: new ObjectId(id), ownerId, archivedAt: { $exists: true } },
        { $set: { updatedAt }, $unset: { archivedAt: "" } },
      );
      return result.modifiedCount === 1;
    },

    /** Deletes, freeing an active slot when the customer was active; the counter is built first, as in `archiveOwned`. */
    async deleteOwned(id: string, ownerId: string): Promise<boolean> {
      if (!OBJECT_ID.test(id)) {
        return false;
      }
      await active.count(ownerId);
      const deleted = await customers.findOneAndDelete({ _id: new ObjectId(id), ownerId });
      if (deleted && !deleted.archivedAt) {
        await active.release(ownerId, 1);
      }
      return deleted !== null;
    },
  };
}

export type CustomerStore = ReturnType<typeof createCustomerStore>;
