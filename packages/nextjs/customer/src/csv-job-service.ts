import { CSV_JOB_EVENTS, MAX_MESSAGE_BYTES, type CallbackEvent, type ExportCustomer } from "./csv-job-contracts";
import type { ImportRow, Mapping } from "./import";
import type { CsvJobKind, CsvJobStatus, CsvJobStore } from "./csv-job-store";
import type { CustomerService } from "./service-types";

/** A job that has not finished in this long is shown as failed, so the user can try again. */
export const STALE_AFTER_MS = 10 * 60 * 1000;

const TOO_LARGE_IMPORT = "The file is too large to import. Split it into smaller files.";
const TOO_LARGE_EXPORT = "There are too many customers to export at once. Narrow the list with a search or filter.";
const QUEUE_FAILED = "The job could not be queued. Try again.";
const APPLY_FAILED = "The import could not be completed. Try again.";
const TIMED_OUT = "The job took too long. Try again.";

export interface CsvJobDeps {
  store: CsvJobStore;
  customers: Pick<CustomerService, "importCustomers">;
  /** Publishes a JSON event to a URL through QStash. */
  publish: (destination: string, body: string) => Promise<void>;
  workerUrl: () => string;
  callbackUrl: () => string;
  now?: () => Date;
}

export type StartResult = { ok: true; jobId: string } | { ok: false; error: string };

export interface CsvJobView {
  id: string;
  kind: CsvJobKind;
  status: CsvJobStatus;
  failureMessage?: string;
  created?: number;
  skipped?: ImportRow[];
  /** Export result, base64 of the CSV file. */
  csvBase64?: string;
}

export function createCsvJobService({ store, customers, publish, workerUrl, callbackUrl, now = () => new Date() }: CsvJobDeps) {
  /** Rejects an oversized event before a job exists, then queues it and fails the job when QStash refuses. */
  async function start(
    ownerId: string,
    kind: CsvJobKind,
    tooLarge: string,
    build: (jobId: string) => object,
  ): Promise<StartResult> {
    const jobId = await store.create(ownerId, kind, now());
    const body = JSON.stringify(build(jobId));
    if (Buffer.byteLength(body) > MAX_MESSAGE_BYTES) {
      await store.fail(jobId, ownerId, tooLarge, now());
      return { ok: false, error: tooLarge };
    }
    try {
      await publish(workerUrl(), body);
    } catch {
      await store.fail(jobId, ownerId, QUEUE_FAILED, now());
      return { ok: false, error: QUEUE_FAILED };
    }
    return { ok: true, jobId };
  }

  async function applyImport(event: Extract<CallbackEvent, { event: "customer.csv.import.parsed" }>) {
    if (!(await store.claim(event.jobId, event.ownerId, "import", now()))) {
      return;
    }
    try {
      const result = await customers.importCustomers(event.ownerId, event.rows);
      const skipped = result.rows.filter((row) => row.status !== "valid");
      await store.finishImport(event.jobId, event.ownerId, result.created, skipped, now());
    } catch {
      await store.fail(event.jobId, event.ownerId, APPLY_FAILED, now());
    }
  }

  return {
    startImport(ownerId: string, csv: string, mapping: Mapping): Promise<StartResult> {
      return start(ownerId, "import", TOO_LARGE_IMPORT, (jobId) => ({
        event: CSV_JOB_EVENTS.importRequested,
        jobId,
        ownerId,
        callbackUrl: callbackUrl(),
        csv,
        mapping,
      }));
    },

    startExport(ownerId: string, exportCustomers: readonly ExportCustomer[]): Promise<StartResult> {
      return start(ownerId, "export", TOO_LARGE_EXPORT, (jobId) => ({
        event: CSV_JOB_EVENTS.exportRequested,
        jobId,
        ownerId,
        callbackUrl: callbackUrl(),
        customers: exportCustomers,
      }));
    },

    /** The state of one of the owner's jobs, or null when there is none with that id. */
    async status(ownerId: string, jobId: string): Promise<CsvJobView | null> {
      const job = await store.find(jobId, ownerId);
      if (!job) {
        return null;
      }
      const stale = (job.status === "queued" || job.status === "applying") &&
        now().getTime() - job.updatedAt.getTime() > STALE_AFTER_MS;
      return {
        id: jobId,
        kind: job.kind,
        status: stale ? "failed" : job.status,
        ...(stale ? { failureMessage: TIMED_OUT } : job.failureMessage ? { failureMessage: job.failureMessage } : {}),
        ...(job.created === undefined ? {} : { created: job.created }),
        ...(job.skipped ? { skipped: job.skipped } : {}),
        ...(job.csv ? { csvBase64: Buffer.from(job.csv.buffer).toString("base64") } : {}),
      };
    },

    /** Applies the worker's answer once; a repeated or unknown delivery changes nothing. */
    async applyCallback(event: CallbackEvent): Promise<void> {
      switch (event.event) {
        case CSV_JOB_EVENTS.importParsed:
          return applyImport(event);
        case CSV_JOB_EVENTS.exportGenerated:
          await store.finishExport(event.jobId, event.ownerId, Buffer.from(event.csvBase64, "base64"), now());
          return;
        default:
          await store.fail(event.jobId, event.ownerId, event.reason, now());
      }
    },
  };
}

export type CsvJobService = ReturnType<typeof createCsvJobService>;
