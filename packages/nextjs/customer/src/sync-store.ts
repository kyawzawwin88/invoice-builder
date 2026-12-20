import type { Db } from "mongodb";
import type { Mapping, SyncField, SyncValues } from "./sync-mapping";
import type { ProviderId } from "./sync-providers";

const DUPLICATE_KEY = 11000;

export interface ConnectionDoc {
  ownerId: string;
  provider: ProviderId;
  /** Encrypted JSON of the tokens; never returned to a page. */
  tokens: string;
  accountId: string;
  mapping: Mapping;
  connectedAt: Date;
}

/** Ties one provider record to one customer. `values` is what the sync last wrote, field by field. */
export interface LinkDoc {
  ownerId: string;
  provider: ProviderId;
  externalId: string;
  customerId: string;
  values: SyncValues;
  syncedAt: Date;
}

export interface Conflict {
  externalId: string;
  customerId: string;
  customerName: string;
  field: SyncField;
  local: string;
  provider: string;
}

export interface RecordError {
  externalId: string;
  name: string;
  message: string;
}

export const COUNT_KEYS = ["created", "updated", "linked", "unchanged", "conflicts", "failed"] as const;

export interface RunDoc {
  ownerId: string;
  provider: ProviderId;
  startedAt: Date;
  finishedAt: Date;
  status: "succeeded" | "partial" | "failed";
  counts: Record<(typeof COUNT_KEYS)[number], number>;
  conflicts: Conflict[];
  errors: RecordError[];
  /** Why the whole run failed, when it did. */
  message?: string;
}

/** The sync's own data in an app's database. Every read and write names the owner. */
export function createSyncStore(db: Db) {
  const connections = db.collection<ConnectionDoc>("customer_sync_connections");
  const links = db.collection<LinkDoc>("customer_sync_links");
  const runs = db.collection<RunDoc>("customer_sync_runs");
  const states = db.collection<{ _id: string; ownerId: string; provider: ProviderId; expiresAt: Date }>(
    "customer_sync_states",
  );
  const locks = db.collection<{ _id: string; token: string; until: Date }>("customer_sync_locks");
  const lockId = (ownerId: string, provider: ProviderId) => `${ownerId}:${provider}`;

  return {
    /** The unique indexes: one connection per owner and provider, one link per provider record. */
    async ensureIndexes(): Promise<void> {
      await connections.createIndex({ ownerId: 1, provider: 1 }, { unique: true }, undefined);
      await links.createIndex({ ownerId: 1, provider: 1, externalId: 1 }, { unique: true }, undefined);
      await runs.createIndex({ ownerId: 1, provider: 1, startedAt: -1 });
      await states.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }, undefined);
    },

    findConnection(ownerId: string, provider: ProviderId): Promise<ConnectionDoc | null> {
      return connections.findOne({ ownerId, provider }, { projection: { _id: 0 } });
    },

    /** A new connection takes the default mapping; reconnecting keeps the mapping the user saved. */
    async saveConnection(doc: ConnectionDoc): Promise<void> {
      const { mapping, ...rest } = doc;
      await connections.updateOne(
        { ownerId: doc.ownerId, provider: doc.provider },
        { $set: rest, $setOnInsert: { mapping } },
        { upsert: true },
      );
    },

    async setTokens(ownerId: string, provider: ProviderId, tokens: string): Promise<void> {
      await connections.updateOne({ ownerId, provider }, { $set: { tokens } });
    },

    async setMapping(ownerId: string, provider: ProviderId, mapping: Mapping): Promise<void> {
      await connections.updateOne({ ownerId, provider }, { $set: { mapping } });
    },

    async deleteConnection(ownerId: string, provider: ProviderId): Promise<void> {
      await connections.deleteOne({ ownerId, provider });
    },

    async createState(state: string, ownerId: string, provider: ProviderId, expiresAt: Date): Promise<void> {
      await states.insertOne({ _id: state, ownerId, provider, expiresAt });
    },

    /** True once: the state is deleted as it is used, and must belong to this owner and provider. */
    async consumeState(state: string, ownerId: string, provider: ProviderId, now: Date): Promise<boolean> {
      const result = await states.deleteOne({ _id: state, ownerId, provider, expiresAt: { $gt: now } });
      return result.deletedCount === 1;
    },

    async listLinks(ownerId: string, provider: ProviderId): Promise<LinkDoc[]> {
      return links.find({ ownerId, provider }, { projection: { _id: 0 } }).toArray();
    },

    async saveLink(link: LinkDoc): Promise<void> {
      const { ownerId, provider, externalId, ...rest } = link;
      await links.updateOne({ ownerId, provider, externalId }, { $set: rest }, { upsert: true });
    },

    /** True when this caller now holds the lease; an expired lease is taken over. */
    async acquire(ownerId: string, provider: ProviderId, token: string, until: Date, now: Date): Promise<boolean> {
      try {
        await locks.insertOne({ _id: lockId(ownerId, provider), token, until });
        return true;
      } catch (error) {
        if ((error as { code?: number }).code !== DUPLICATE_KEY) {
          throw error;
        }
      }
      const taken = await locks.updateOne(
        { _id: lockId(ownerId, provider), until: { $lt: now } },
        { $set: { token, until } },
      );
      return taken.matchedCount === 1;
    },

    async release(ownerId: string, provider: ProviderId, token: string): Promise<void> {
      await locks.deleteOne({ _id: lockId(ownerId, provider), token });
    },

    async saveRun(run: RunDoc): Promise<void> {
      await runs.insertOne({ ...run });
    },

    latestRun(ownerId: string, provider: ProviderId): Promise<RunDoc | null> {
      return runs.findOne({ ownerId, provider }, { sort: { startedAt: -1, _id: -1 }, projection: { _id: 0 } });
    },
  };
}

export type SyncStore = ReturnType<typeof createSyncStore>;
