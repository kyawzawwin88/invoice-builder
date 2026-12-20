import { randomUUID } from "node:crypto";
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

const DUPLICATE_KEY = 11000;

/** How a workspace lock behaves; tests shorten it. */
export interface LockOptions {
  /** A lock whose holder died is taken over after this long. Must outlast any one locked section. */
  leaseMs: number;
  /** How long to wait for a busy lock before giving up with an error. */
  waitMs: number;
  /** Pause between attempts on a busy lock. */
  retryMs: number;
}

const DEFAULT_LOCK: LockOptions = { leaseMs: 10_000, waitMs: 5_000, retryMs: 10 };

/** Every read and write is scoped to the owner, so another user's customer looks missing. */
export function createCustomerStore(db: Db, lock: LockOptions = DEFAULT_LOCK) {
  const customers = db.collection<NewCustomerDoc>("customers");
  const locks = db.collection<{ _id: string; token: string; until: Date }>("customer_workspace_locks");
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

  /** True when this caller now holds the owner's lock: it was free, or its lease had run out. */
  async function tryLock(ownerId: string, token: string): Promise<boolean> {
    const until = new Date(Date.now() + lock.leaseMs);
    try {
      await locks.insertOne({ _id: ownerId, token, until });
      return true;
    } catch (error) {
      if ((error as { code?: number }).code !== DUPLICATE_KEY) {
        throw error;
      }
    }
    const taken = await locks.updateOne(
      { _id: ownerId, until: { $lt: new Date() } },
      { $set: { token, until } },
    );
    return taken.matchedCount === 1;
  }

  return {
    /**
     * Runs `section` as the only locked section for this workspace at a time, so a capacity
     * decision and the write that uses it cannot interleave with another request's. The lock is
     * one document keyed by owner (`_id` is unique, so inserting it is the atomic acquire); it
     * works on a standalone MongoDB, which has no transactions. It is released when `section`
     * settles, and a crashed holder's lock expires after `leaseMs`.
     */
    async withWorkspaceLock<T>(ownerId: string, section: () => Promise<T>): Promise<T> {
      const token = randomUUID();
      const deadline = Date.now() + lock.waitMs;
      while (!(await tryLock(ownerId, token))) {
        if (Date.now() >= deadline) {
          throw new Error("Timed out waiting for the workspace lock");
        }
        await new Promise((resolve) => setTimeout(resolve, lock.retryMs));
      }
      try {
        return await section();
      } finally {
        await locks.deleteOne({ _id: ownerId, token });
      }
    },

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
