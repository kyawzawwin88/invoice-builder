import {
  CSV_JOB_EVENTS,
  exportRequestedSchema,
  importRequestedSchema,
  MAX_MESSAGE_BYTES,
  type CallbackEvent,
  type ExportCustomer,
} from "./csv-job-contracts";
import type { Mapping } from "./import";
import { englishText } from "./problem";
import { EXPORT_ERRORS } from "./messages/export";
import { IMPORT_ERRORS } from "./messages/import-errors";
import type { CsvJobKind, CsvJobStore } from "./csv-job-store";
import { toCsvJobView, type CsvJobView } from "./csv-job-view";
import type { CustomerService } from "./service-types";

export { STALE_AFTER_MS, type CsvJobView } from "./csv-job-view";

const TOO_LARGE_IMPORT = englishText(IMPORT_ERRORS, { key: "tooLargeToImport" });
const TOO_LARGE_EXPORT = englishText(EXPORT_ERRORS, { key: "tooLarge" });
const QUEUE_FAILED = englishText(IMPORT_ERRORS, { key: "queueFailed" });
const NOT_STARTED = englishText(IMPORT_ERRORS, { key: "notStarted" });
const APPLY_FAILED = englishText(IMPORT_ERRORS, { key: "applyFailed" });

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

/** The request as JSON, or null when it breaks its schema, such as a callback URL that is not a URL. */
function serialize(build: () => object): string | null {
  try {
    return JSON.stringify(build());
  } catch {
    return null;
  }
}

type Clock = () => Date;
type Deps = CsvJobDeps & { now: Clock };
type ParsedImport = Extract<CallbackEvent, { event: "customer.csv.import.parsed" }>;

/** Fails the job with a fixed message the user can read, and answers the start with it. */
async function reject(store: CsvJobStore, now: Clock, jobId: string, ownerId: string, error: string): Promise<StartResult> {
  await store.fail(jobId, ownerId, error, now());
  return { ok: false, error };
}

/** Builds the validated event for a new job, then queues it; every failure leaves a failed job. */
async function startJob(
  { store, publish, workerUrl, now }: Deps,
  ownerId: string,
  kind: CsvJobKind,
  tooLarge: string,
  build: (jobId: string) => object,
): Promise<StartResult> {
  const jobId = await store.create(ownerId, kind, now());
  const body = serialize(() => build(jobId));
  if (body === null) {
    return reject(store, now, jobId, ownerId, NOT_STARTED);
  }
  if (Buffer.byteLength(body) > MAX_MESSAGE_BYTES) {
    return reject(store, now, jobId, ownerId, tooLarge);
  }
  try {
    await publish(workerUrl(), body);
  } catch {
    return reject(store, now, jobId, ownerId, QUEUE_FAILED);
  }
  return { ok: true, jobId };
}

async function applyImport({ store, customers, now }: Deps, event: ParsedImport) {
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

export function createCsvJobService(options: CsvJobDeps) {
  const deps: Deps = { ...options, now: options.now ?? (() => new Date()) };
  const { store, callbackUrl, now } = deps;
  return {
    startImport(ownerId: string, csv: string, mapping: Mapping): Promise<StartResult> {
      return startJob(deps, ownerId, "import", TOO_LARGE_IMPORT, (jobId) =>
        importRequestedSchema.parse({
          event: CSV_JOB_EVENTS.importRequested,
          jobId,
          ownerId,
          callbackUrl: callbackUrl(),
          csv,
          mapping,
        }),
      );
    },

    startExport(ownerId: string, exportCustomers: readonly ExportCustomer[]): Promise<StartResult> {
      return startJob(deps, ownerId, "export", TOO_LARGE_EXPORT, (jobId) =>
        exportRequestedSchema.parse({
          event: CSV_JOB_EVENTS.exportRequested,
          jobId,
          ownerId,
          callbackUrl: callbackUrl(),
          customers: exportCustomers,
        }),
      );
    },

    /** The state of one of the owner's jobs, or null when there is none with that id. */
    async status(ownerId: string, jobId: string): Promise<CsvJobView | null> {
      const job = await store.find(jobId, ownerId);
      return job ? toCsvJobView(jobId, job, now()) : null;
    },

    /** Applies the worker's answer once; a repeated or unknown delivery changes nothing. */
    async applyCallback(event: CallbackEvent): Promise<void> {
      switch (event.event) {
        case CSV_JOB_EVENTS.importParsed:
          return applyImport(deps, event);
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
