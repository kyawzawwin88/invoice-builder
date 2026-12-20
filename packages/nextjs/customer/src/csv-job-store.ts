import { Binary, ObjectId, type Db } from "mongodb";
import type { ImportRow } from "./import";

export type CsvJobKind = "import" | "export";
export type CsvJobStatus = "queued" | "applying" | "finished" | "failed";

export interface CsvJobDoc {
  _id: ObjectId;
  ownerId: string;
  kind: CsvJobKind;
  status: CsvJobStatus;
  failureMessage?: string;
  /** Import result: customers created, and the rows that were not imported. */
  created?: number;
  skipped?: ImportRow[];
  /** Export result: the CSV file. */
  csv?: Binary;
  createdAt: Date;
  updatedAt: Date;
}

function toId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

const OPEN: CsvJobStatus[] = ["queued", "applying"];

/**
 * Every query carries `ownerId`, so a job is only reachable by the user who started it. State
 * changes are conditional updates on the expected status, which makes a duplicate delivery of
 * the worker's answer a no-op.
 */
export function createCsvJobStore(db: Db) {
  const jobs = db.collection<CsvJobDoc>("customer_csv_jobs");
  return {
    async create(ownerId: string, kind: CsvJobKind, now: Date): Promise<string> {
      const _id = new ObjectId();
      await jobs.insertOne({ _id, ownerId, kind, status: "queued", createdAt: now, updatedAt: now });
      return _id.toHexString();
    },

    async find(id: string, ownerId: string): Promise<CsvJobDoc | null> {
      const _id = toId(id);
      return _id ? jobs.findOne({ _id, ownerId }) : null;
    },

    /** Takes the queued job of this kind for the one delivery that applies the answer. */
    async claim(id: string, ownerId: string, kind: CsvJobKind, now: Date): Promise<boolean> {
      const _id = toId(id);
      if (!_id) {
        return false;
      }
      const result = await jobs.updateOne(
        { _id, ownerId, kind, status: "queued" },
        { $set: { status: "applying", updatedAt: now } },
      );
      return result.modifiedCount === 1;
    },

    async finishImport(id: string, ownerId: string, created: number, skipped: ImportRow[], now: Date) {
      await jobs.updateOne(
        { _id: new ObjectId(id), ownerId, status: "applying" },
        { $set: { status: "finished", created, skipped, updatedAt: now } },
      );
    },

    async finishExport(id: string, ownerId: string, csv: Buffer, now: Date): Promise<boolean> {
      const _id = toId(id);
      if (!_id) {
        return false;
      }
      const result = await jobs.updateOne(
        { _id, ownerId, kind: "export", status: "queued" },
        { $set: { status: "finished", csv: new Binary(csv), updatedAt: now } },
      );
      return result.modifiedCount === 1;
    },

    async fail(id: string, ownerId: string, message: string, now: Date) {
      const _id = toId(id);
      if (_id) {
        await jobs.updateOne(
          { _id, ownerId, status: { $in: OPEN } },
          { $set: { status: "failed", failureMessage: message, updatedAt: now } },
        );
      }
    },
  };
}

export type CsvJobStore = ReturnType<typeof createCsvJobStore>;
