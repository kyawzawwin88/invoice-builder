"use client";

import { useEffect, useState } from "react";
import type { CsvJobView } from "./csv-job-service";

/** Reads the state of a job; wired by the app to its own server action. */
export type CsvJobStatusAction = (jobId: string) => Promise<CsvJobView | null>;

export const POLL_MS = 1500;

export const isOpen = (view: Pick<CsvJobView, "status"> | null | undefined) =>
  view === undefined || view?.status === "queued" || view?.status === "applying";

/**
 * Polls a job until it finishes or fails. `undefined` means no answer yet, `null` means the
 * job does not exist. A failed request is not an answer: the next poll tries again.
 */
export function useCsvJob<View extends Pick<CsvJobView, "status">>(
  jobId: string,
  status: (jobId: string) => Promise<View | null>,
): View | null | undefined {
  const [view, setView] = useState<View | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      const next = await status(jobId).catch(() => undefined);
      if (!active) {
        return;
      }
      if (next !== undefined) {
        setView(next);
      }
      if (isOpen(next)) {
        timer = setTimeout(poll, POLL_MS);
      }
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [jobId, status]);
  return view;
}
