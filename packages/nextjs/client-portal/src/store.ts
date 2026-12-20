import { ObjectId, type Db } from "mongodb";

/** One emailed login link. `tokenHash` is the SHA-256 of the token; the token is never stored. */
export interface LinkDoc {
  _id: ObjectId;
  ownerId: string;
  customerId: string;
  tokenHash: string;
  sentTo: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
}

/** A portal visit started from a link; bound to one customer in one workspace. */
export interface SessionDoc {
  _id: ObjectId;
  tokenHash: string;
  linkId: ObjectId;
  ownerId: string;
  customerId: string;
  createdAt: Date;
  expiresAt: Date;
}

export type NewLink = Omit<LinkDoc, "_id" | "revokedAt">;
export type NewSession = Omit<SessionDoc, "_id">;

const RECENT_LINKS = 20;

function toId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

/**
 * Links are listed and revoked only through the owner that sent them; sessions and links are
 * found by token hash. Expired sessions are removed by a TTL index (and are rejected anyway).
 */
export function createPortalStore(db: Db) {
  const links = db.collection<LinkDoc>("portal_links");
  const sessions = db.collection<SessionDoc>("portal_sessions");

  return {
    async ensureIndexes(): Promise<void> {
      await Promise.all([
        links.createIndex({ tokenHash: 1 }, { unique: true }, undefined),
        links.createIndex({ ownerId: 1, customerId: 1, createdAt: -1 }),
        sessions.createIndex({ tokenHash: 1 }, { unique: true }, undefined),
        sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }, undefined),
      ]);
    },

    async insertLink(doc: NewLink): Promise<ObjectId> {
      return (await links.insertOne(doc as LinkDoc)).insertedId;
    },

    findLinkByHash: (tokenHash: string): Promise<LinkDoc | null> => links.findOne({ tokenHash }),

    findLinkById: (id: ObjectId): Promise<LinkDoc | null> => links.findOne({ _id: id }),

    listLinks: (ownerId: string, customerId: string): Promise<LinkDoc[]> =>
      links.find({ ownerId, customerId }).sort({ createdAt: -1 }).limit(RECENT_LINKS).toArray(),

    /** True when the owner's link was active and is now revoked; false for unknown, foreign or already revoked. */
    async revokeLink(ownerId: string, id: string, at: Date): Promise<boolean> {
      const _id = toId(id);
      if (!_id) {
        return false;
      }
      const result = await links.updateOne({ _id, ownerId, revokedAt: { $exists: false } }, { $set: { revokedAt: at } });
      return result.modifiedCount === 1;
    },

    async insertSession(doc: NewSession): Promise<void> {
      await sessions.insertOne(doc as SessionDoc);
    },

    findSessionByHash: (tokenHash: string): Promise<SessionDoc | null> => sessions.findOne({ tokenHash }),

    async deleteSession(tokenHash: string): Promise<void> {
      await sessions.deleteOne({ tokenHash });
    },
  };
}

export type PortalStore = ReturnType<typeof createPortalStore>;
