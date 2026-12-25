import { STALE_AFTER_MS } from "@invoice-builder/nextjs-customer";
import { MAX_MESSAGE_BYTES } from "@invoice-builder/nextjs-queue";
import { PAYMENT_CSV_EVENTS, requestedSchema, type CallbackEvent } from "./contracts";
import type { Mapping } from "./fields";
import { checkRows, type FileSettings, type SkippedRow } from "./rows";
import type { ImportDoc, ImportStatus, PaymentRecordStore } from "./store";

const TOO_LARGE = "The file is too large to import. Split it into smaller files.";
export const NOT_STARTED = "The import could not be started. Try again.";
const TIMED_OUT = "The import took too long. Try again.";
export const ALREADY_IMPORTED = "Already imported";

export interface PaymentRecordDeps {
  store: PaymentRecordStore;
  /** Publishes a JSON event to a URL through QStash. */
  publish: (destination: string, body: string) => Promise<void>;
  workerUrl: () => string;
  callbackUrl: () => string;
  now?: () => Date;
}

export type StartResult = { ok: true; jobId: string } | { ok: false; error: string };

/** What the page may see of an import. */
export interface ImportView {
  status: ImportStatus;
  failureMessage?: string;
  created?: number;
  skipped?: SkippedRow[];
}

/** An import still queued past the deadline reads as failed, so the user can try again. */
function toView({ status, failureMessage, created, skipped, updatedAt }: ImportDoc, now: Date): ImportView {
  if (status === "queued" && now.getTime() - updatedAt.getTime() > STALE_AFTER_MS) {
    return { status: "failed", failureMessage: TIMED_OUT };
  }
  return { status, failureMessage, created, skipped };
}

type Parsed = Extract<CallbackEvent, { event: "payment.csv.import.parsed" }>;

/**
 * Stores a parsed file. Every step is safe to repeat, so a failed or duplicate delivery can run
 * again. The error carries no cause: a database error could hold record values, and it is logged.
 */
async function applyRows(store: PaymentRecordStore, { jobId, ownerId, rows }: Parsed, now: Date) {
  try {
    const job = await store.findImport(jobId, ownerId);
    if (job?.status !== "queued") {
      return;
    }
    const { records, skipped } = checkRows(rows, job, now);
    const repeated = await store.addRecords(ownerId, jobId, records, now);
    const all = [...skipped, ...repeated.map((row) => ({ row, reasons: [ALREADY_IMPORTED] }))];
    all.sort((a, b) => a.row - b.row);
    await store.finishImport(jobId, ownerId, records.length - repeated.length, all, now);
  } catch {
    throw new Error("The payment import could not be applied");
  }
}

export function createPaymentRecordService({ store, publish, workerUrl, callbackUrl, now = () => new Date() }: PaymentRecordDeps) {
  return {
    /**
     * Queues the file for the worker. It never rejects: every failure answers with a fixed message,
     * and marks the import failed when the database allows it.
     */
    async startImport(ownerId: string, csv: string, mapping: Mapping, settings: FileSettings): Promise<StartResult> {
      let jobId: string;
      try {
        jobId = await store.createImport(ownerId, settings, now());
      } catch {
        return { ok: false, error: NOT_STARTED };
      }
      let error = NOT_STARTED;
      try {
        const event = { event: PAYMENT_CSV_EVENTS.requested, jobId, ownerId, callbackUrl: callbackUrl(), csv, mapping };
        const body = JSON.stringify(requestedSchema.parse(event));
        if (Buffer.byteLength(body) > MAX_MESSAGE_BYTES) {
          error = TOO_LARGE;
        } else {
          await publish(workerUrl(), body);
          return { ok: true, jobId };
        }
      } catch {
        // The cause may quote the file, so only the fixed message leaves here.
      }
      // Best effort: an import left queued reads as failed after the deadline.
      await store.failImport(jobId, ownerId, error, now()).catch(() => undefined);
      return { ok: false, error };
    },

    /** The state of one of the owner's imports, or null when there is none with that id. */
    async status(ownerId: string, jobId: string): Promise<ImportView | null> {
      const job = await store.findImport(jobId, ownerId);
      return job ? toView(job, now()) : null;
    },

    list: (ownerId: string) => store.list(ownerId),

    /** Applies the worker's answer once; a repeated or unknown delivery changes nothing. */
    async applyCallback(event: CallbackEvent): Promise<void> {
      if (event.event === PAYMENT_CSV_EVENTS.failed) {
        return store.failImport(event.jobId, event.ownerId, event.reason, now());
      }
      await applyRows(store, event, now());
    },
  };
}

export type PaymentRecordService = ReturnType<typeof createPaymentRecordService>;
