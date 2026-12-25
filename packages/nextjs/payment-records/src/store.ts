import { ObjectId, type Collection, type Db } from "mongodb";
import type { Candidate, FileSettings, SkippedRow } from "./rows";

export type ImportStatus = "queued" | "finished" | "failed";

export interface ImportDoc extends FileSettings {
  _id: ObjectId;
  ownerId: string;
  status: ImportStatus;
  failureMessage?: string;
  created?: number;
  skipped?: SkippedRow[];
  createdAt: Date;
  updatedAt: Date;
}

/** An imported record waiting for review. It refers to no invoice. */
export interface RecordDoc extends Omit<Candidate, "row"> {
  _id: ObjectId;
  ownerId: string;
  importId: string;
  status: "to-review";
  createdAt: Date;
}

function toId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

/** Adds the records the owner does not have yet. Returns the rows another import already added. */
async function addRecords(
  records: Collection<RecordDoc>,
  ownerId: string,
  importId: string,
  candidates: readonly Candidate[],
  now: Date,
): Promise<number[]> {
  if (candidates.length === 0) {
    return [];
  }
  await records.bulkWrite(
    candidates.map(({ date, amount, currency, reference, payer, fingerprint }) => ({
      updateOne: {
        filter: { ownerId, fingerprint },
        update: { $setOnInsert: { date, amount, currency, reference, payer, importId, status: "to-review", createdAt: now } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  const fingerprints = candidates.map(({ fingerprint }) => fingerprint);
  const earlier = await records.find({ ownerId, fingerprint: { $in: fingerprints }, importId: { $ne: importId } }).toArray();
  const existing = new Set(earlier.map(({ fingerprint }) => fingerprint));
  return candidates.filter(({ fingerprint }) => existing.has(fingerprint)).map(({ row }) => row);
}

/**
 * Every query carries `ownerId`. The unique index on owner and fingerprint is what keeps a repeated,
 * concurrent or redelivered import from adding a record twice.
 */
export function createPaymentRecordStore(db: Db) {
  const imports = db.collection<ImportDoc>("payment_record_imports");
  const records = db.collection<RecordDoc>("payment_records");

  /** Moves a queued import to its end state; anything else is left alone. */
  async function close(id: string, ownerId: string, set: Partial<ImportDoc>, now: Date) {
    const _id = toId(id);
    if (_id) {
      await imports.updateOne({ _id, ownerId, status: "queued" }, { $set: { ...set, updatedAt: now } });
    }
  }

  return {
    async ensureIndexes() {
      await records.createIndex({ ownerId: 1, fingerprint: 1 }, { unique: true });
      await records.createIndex({ ownerId: 1, date: -1 });
    },

    async createImport(ownerId: string, settings: FileSettings, now: Date): Promise<string> {
      const _id = new ObjectId();
      await imports.insertOne({ _id, ownerId, ...settings, status: "queued", createdAt: now, updatedAt: now });
      return _id.toHexString();
    },

    async findImport(id: string, ownerId: string): Promise<ImportDoc | null> {
      const _id = toId(id);
      return _id ? imports.findOne({ _id, ownerId }) : null;
    },

    finishImport: (id: string, ownerId: string, created: number, skipped: SkippedRow[], now: Date) =>
      close(id, ownerId, { status: "finished", created, skipped }, now),

    failImport: (id: string, ownerId: string, failureMessage: string, now: Date) =>
      close(id, ownerId, { status: "failed", failureMessage }, now),

    addRecords: (ownerId: string, importId: string, candidates: readonly Candidate[], now: Date) =>
      addRecords(records, ownerId, importId, candidates, now),

    list: (ownerId: string): Promise<RecordDoc[]> => records.find({ ownerId }).sort({ date: -1, _id: 1 }).toArray(),
  };
}

export type PaymentRecordStore = ReturnType<typeof createPaymentRecordStore>;
