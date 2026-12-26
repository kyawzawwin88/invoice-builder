import { MongoServerError, ObjectId, type Collection, type Db } from "mongodb";

export type DeliveryStatus = "sending" | "sent" | "failed" | "unconfirmed";
export type AttemptOutcome = Exclude<DeliveryStatus, "sending">;

export interface DeliveryAttempt {
  id: string;
  startedAt: Date;
  endedAt?: Date;
  outcome?: AttemptOutcome;
  /** Fixed, safe text; never a provider's. */
  message?: string;
}

/** One intended send of one invoice. The email body and the PDF are not kept here. */
export interface DeliveryDoc {
  _id: ObjectId;
  ownerId: string;
  invoiceId: string;
  /** Made with the send form, so a repeated submission finds the first. */
  key: string;
  /** Absent on an invoice email, which includes every delivery stored before reminders. */
  kind?: "reminder";
  to: string[];
  cc: string[];
  status: DeliveryStatus;
  /** When the latest attempt started. */
  attemptedAt: Date;
  attempts: DeliveryAttempt[];
}

const DUPLICATE_KEY = 11000;

/** False when the write would break a unique index; any other error is passed on. */
async function unlessDuplicate(write: () => Promise<boolean>): Promise<boolean> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
      return false;
    }
    throw error;
  }
}

function createReads(deliveries: Collection<DeliveryDoc>) {
  return {
    async ensureIndexes(): Promise<void> {
      await deliveries.createIndex({ ownerId: 1, invoiceId: 1, key: 1 }, { unique: true });
      // At most one delivery of an invoice is being sent at a time.
      await deliveries.createIndex(
        { ownerId: 1, invoiceId: 1 },
        { unique: true, partialFilterExpression: { status: "sending" }, name: "oneSending" },
      );
    },

    /** Newest first. */
    list(ownerId: string, invoiceId: string): Promise<DeliveryDoc[]> {
      return deliveries.find({ ownerId, invoiceId }).sort({ _id: -1 }).toArray();
    },

    findByKey(ownerId: string, invoiceId: string, key: string): Promise<DeliveryDoc | null> {
      return deliveries.findOne({ ownerId, invoiceId, key });
    },

    async find(ownerId: string, invoiceId: string, id: string): Promise<DeliveryDoc | null> {
      return ObjectId.isValid(id) ? deliveries.findOne({ _id: new ObjectId(id), ownerId, invoiceId }) : null;
    },

  };
}

function createStarts(deliveries: Collection<DeliveryDoc>) {
  return {
    /** Deliveries still `sending` since `staleBefore` have no known outcome. */
    async expire(ownerId: string, invoiceId: string, staleBefore: Date): Promise<void> {
      await deliveries.updateMany(
        { ownerId, invoiceId, status: "sending", attemptedAt: { $lte: staleBefore } },
        { $set: { status: "unconfirmed" } },
      );
    },

    /** False when the key is taken or a delivery of the invoice is being sent. */
    insert(delivery: DeliveryDoc): Promise<boolean> {
      return unlessDuplicate(async () => (await deliveries.insertOne(delivery)).acknowledged);
    },

    /**
     * Adds an attempt to a delivery that is as it was read. False when another attempt was added
     * meanwhile, or a delivery of the invoice is being sent, so concurrent retries start one.
     */
    restart({ _id, ownerId, attempts }: DeliveryDoc, attempt: DeliveryAttempt): Promise<boolean> {
      return unlessDuplicate(async () => {
        const result = await deliveries.updateOne(
          { _id, ownerId, status: { $in: ["failed", "unconfirmed"] }, attempts: { $size: attempts.length } },
          { $set: { status: "sending", attemptedAt: attempt.startedAt }, $push: { attempts: attempt } },
        );
        return result.matchedCount === 1;
      });
    },

  };
}

function createSettles(deliveries: Collection<DeliveryDoc>) {
  return {
    /** The provider accepted an attempt. This holds even if a later attempt has started since. */
    async accept(id: ObjectId, attemptId: string, now: Date): Promise<void> {
      await deliveries.updateOne(
        { _id: id, "attempts.id": attemptId },
        { $set: { status: "sent", "attempts.$.outcome": "sent", "attempts.$.endedAt": now } },
      );
    },

    /** Ends the latest attempt without success. A superseded attempt or a sent delivery is left alone. */
    async reject(
      id: ObjectId,
      index: number,
      attempt: Required<Pick<DeliveryAttempt, "id" | "endedAt" | "outcome" | "message">>,
      status: "failed" | "unconfirmed",
    ): Promise<void> {
      const at = `attempts.${index}`;
      await deliveries.updateOne(
        { _id: id, status: { $ne: "sent" }, attempts: { $size: index + 1 }, [`${at}.id`]: attempt.id },
        {
          $set: {
            status,
            [`${at}.endedAt`]: attempt.endedAt,
            [`${at}.outcome`]: attempt.outcome,
            [`${at}.message`]: attempt.message,
          },
        },
      );
    },
  };
}

/** The deliveries of an app's invoices. Every change is a single conditional write. */
export function createDeliveryStore(db: Db) {
  const deliveries = db.collection<DeliveryDoc>("invoiceDeliveries");
  return { ...createReads(deliveries), ...createStarts(deliveries), ...createSettles(deliveries) };
}

export type DeliveryStore = ReturnType<typeof createDeliveryStore>;
