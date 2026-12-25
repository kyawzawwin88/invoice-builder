import { Binary, MongoServerError, ObjectId, type Db } from "mongodb";

export type PdfJobStatus = "pending" | "ready" | "failed";

export interface PdfJobDoc {
  _id: ObjectId;
  ownerId: string;
  invoiceId: string;
  /** The request the job is waiting for; answers to earlier ones are ignored. */
  attemptId: string;
  status: PdfJobStatus;
  failureMessage?: string;
  pdf?: Binary;
  updatedAt: Date;
}

const DUPLICATE_KEY = 11000;

/** One job per owner and invoice. Every change is a single conditional write. */
export function createPdfJobStore(db: Db) {
  const jobs = db.collection<PdfJobDoc>("invoicePdfJobs");

  /** Ends the attempt; false when it is no longer the one the job is waiting for. */
  async function settle(
    ownerId: string,
    invoiceId: string,
    attemptId: string,
    set: Partial<PdfJobDoc>,
  ): Promise<boolean> {
    const result = await jobs.updateOne({ ownerId, invoiceId, attemptId, status: "pending" }, { $set: set });
    return result.matchedCount === 1;
  }

  return {
    async ensureIndexes(): Promise<void> {
      await jobs.createIndex({ ownerId: 1, invoiceId: 1 }, { unique: true });
    },

    find(ownerId: string, invoiceId: string): Promise<PdfJobDoc | null> {
      return jobs.findOne({ ownerId, invoiceId });
    },

    /**
     * Makes the job pending for a new attempt: creates it, or restarts one that failed or has been
     * pending since `staleBefore`. False when the job is ready or still being worked on; the upsert
     * then collides with the unique index, so concurrent calls start one attempt.
     */
    async start(ownerId: string, invoiceId: string, attemptId: string, staleBefore: Date, now: Date): Promise<boolean> {
      try {
        await jobs.updateOne(
          { ownerId, invoiceId, $or: [{ status: "failed" }, { status: "pending", updatedAt: { $lte: staleBefore } }] },
          { $set: { status: "pending", attemptId, updatedAt: now }, $unset: { failureMessage: "" } },
          { upsert: true },
        );
        return true;
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return false;
        }
        throw error;
      }
    },

    complete(ownerId: string, invoiceId: string, attemptId: string, pdf: Buffer, now: Date) {
      return settle(ownerId, invoiceId, attemptId, { status: "ready", pdf: new Binary(pdf), updatedAt: now });
    },

    fail(ownerId: string, invoiceId: string, attemptId: string, message: string, now: Date) {
      return settle(ownerId, invoiceId, attemptId, { status: "failed", failureMessage: message, updatedAt: now });
    },
  };
}

export type PdfJobStore = ReturnType<typeof createPdfJobStore>;
