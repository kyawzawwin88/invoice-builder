import type { ImportRow } from "./import";
import { englishText } from "./problem";
import { IMPORT_ERRORS } from "./messages/import-errors";
import type { CsvJobDoc, CsvJobKind, CsvJobStatus } from "./csv-job-store";

/** A job that has not finished in this long is shown as failed, so the user can try again. */
export const STALE_AFTER_MS = 10 * 60 * 1000;

const TIMED_OUT = englishText(IMPORT_ERRORS, { key: "timedOut" });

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

/** What the page may see of a stored job; an open job past the deadline reads as failed. */
export function toCsvJobView(jobId: string, job: CsvJobDoc, now: Date): CsvJobView {
  const stale = (job.status === "queued" || job.status === "applying") &&
    now.getTime() - job.updatedAt.getTime() > STALE_AFTER_MS;
  return {
    id: jobId,
    kind: job.kind,
    status: stale ? "failed" : job.status,
    ...(stale ? { failureMessage: TIMED_OUT } : job.failureMessage ? { failureMessage: job.failureMessage } : {}),
    ...(job.created === undefined ? {} : { created: job.created }),
    ...(job.skipped ? { skipped: job.skipped } : {}),
    ...(job.csv ? { csvBase64: Buffer.from(job.csv.buffer).toString("base64") } : {}),
  };
}
