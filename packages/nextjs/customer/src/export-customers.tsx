"use client";

import { Toast, ToolbarButton } from "@invoice-builder/nextjs-app-shell";
import { useCallback, useEffect, useState } from "react";
import { isOpen, useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
import type { CsvJobView, StartResult } from "./csv-job-service";
import { exportFilename } from "./export";
import { listHref, type ListQuery } from "./list";

interface ExportCustomersProps {
  /** Starts an export of the customers a list URL query shows; the server parses it again. */
  start: (search: string) => Promise<StartResult>;
  status: CsvJobStatusAction;
  query: ListQuery;
}

/** Saves the export of a finished job as a file in the browser. */
function download(csvBase64: string) {
  const bytes = Uint8Array.from(atob(csvBase64), (char) => char.charCodeAt(0));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([bytes], { type: "text/csv;charset=utf-8" }));
  link.download = exportFilename(new Date());
  link.click();
  URL.revokeObjectURL(link.href);
}

type Outcome = { tone: "success" | "error"; text: string };

/** The Toast text for a job that has stopped: `null` is a job that does not exist. */
function outcome(view: CsvJobView | null): Outcome {
  if (view === null) {
    return { tone: "error", text: "The export could not be found. Try again." };
  }
  if (view.status === "failed") {
    return { tone: "error", text: view.failureMessage ?? "The export failed. Try again." };
  }
  return { tone: "success", text: "Your export was downloaded." };
}

/** Follows one export job, downloads its file once the worker has written it, and reports how it ended. */
function ExportJob({ jobId, status, onDone }: Readonly<{ jobId: string; status: CsvJobStatusAction; onDone: (result: Outcome) => void }>) {
  const view = useCsvJob(jobId, status);
  useEffect(() => {
    if (isOpen(view)) {
      return;
    }
    if (view?.csvBase64) {
      download(view.csvBase64);
    }
    onDone(outcome(view as CsvJobView | null));
  }, [view, onDone]);
  return null;
}

/** A spinner inside the button: hidden from assistive technology, still while reduced motion is asked for. */
function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
    />
  );
}

/** The export button of the customer list: the file is written in the background and then downloaded. */
export function ExportCustomers({ start, status, query }: Readonly<ExportCustomersProps>) {
  const [jobId, setJobId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Outcome | undefined>();

  const finish = useCallback((result: Outcome) => {
    setJobId(undefined);
    setBusy(false);
    setToast(result);
  }, []);

  async function begin() {
    setBusy(true);
    setToast(undefined);
    const started = await start(new URL(listHref(query), "http://list.local").search.slice(1)).catch(() => ({
      ok: false as const,
      error: "The export could not be started. Try again.",
    }));
    if (started.ok) {
      setJobId(started.jobId);
    } else {
      finish({ tone: "error", text: started.error });
    }
  }

  return (
    <>
      <ToolbarButton disabled={busy} aria-busy={busy} onClick={begin}>
        {busy ? <Spinner /> : null}
        Export customers to CSV
      </ToolbarButton>
      {jobId ? <ExportJob key={jobId} jobId={jobId} status={status} onDone={finish} /> : null}
      {toast ? (
        <Toast tone={toast.tone} onDismiss={() => setToast(undefined)}>
          {toast.text}
        </Toast>
      ) : null}
    </>
  );
}
