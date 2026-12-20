import type { Db, ObjectId } from "mongodb";

export interface InAppNotice {
  id: string;
  /** What the notice is about, such as one customer; lets a page ask for only its own notices. */
  subject: string;
  message: string;
  createdAt: Date;
}

interface NoticeDoc {
  _id: ObjectId;
  ownerId: string;
  dedupeKey: string;
  subject: string;
  message: string;
  createdAt: Date;
}

/**
 * In-app notices, one collection per app database. Every read and write is scoped to the owner,
 * and `dedupeKey` is unique per owner, so adding the same notice twice keeps the first.
 */
export function createInAppNotifications(db: Db, now: () => Date = () => new Date()) {
  const notices = db.collection<Omit<NoticeDoc, "_id">>("notifications");

  return {
    async ensureIndexes(): Promise<void> {
      await notices.createIndexes([{ key: { ownerId: 1, dedupeKey: 1 }, unique: true }]);
    },

    /** Idempotent: a repeat of the same `dedupeKey` for the owner changes nothing. */
    async add(ownerId: string, dedupeKey: string, subject: string, message: string): Promise<void> {
      await notices.updateOne(
        { ownerId, dedupeKey },
        { $setOnInsert: { ownerId, dedupeKey, subject, message, createdAt: now() } },
        { upsert: true },
      );
    },

    /** The owner's newest notices about one subject. */
    async listForSubject(ownerId: string, subject: string, limit = 5): Promise<InAppNotice[]> {
      const docs = (await notices
        .find({ ownerId, subject })
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .toArray()) as NoticeDoc[];
      return docs.map((doc) => ({
        id: doc._id.toHexString(),
        subject: doc.subject,
        message: doc.message,
        createdAt: doc.createdAt,
      }));
    },
  };
}

export type InAppNotifications = ReturnType<typeof createInAppNotifications>;
