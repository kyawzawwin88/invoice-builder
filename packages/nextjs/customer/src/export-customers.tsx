"use client";

import { ToolbarButton } from "@invoice-builder/nextjs-app-shell";
import { useEffect, useState } from "react";
import { useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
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

function message(view: CsvJobView | null | undefined): string {
  if (view === null) {
    return "The export could not be found. Try again.";
  }
  if (view?.status === "failed") {
    return view.failureMessage ?? "The export failed. Try again.";
  }
  return view?.status === "finished" ? "Your export was downloaded." : "Preparing your export.";
}

/** Follows one export job and downloads its file once the worker has written it. */
function ExportJob({ jobId, status }: Readonly<{ jobId: string; status: CsvJobStatusAction }>) {
  const view = useCsvJob(jobId, status);
  const csvBase64 = view?.csvBase64;
  useEffect(() => {
    if (csvBase64) {
      download(csvBase64);
    }
  }, [csvBase64]);
  const failed = view === null || view?.status === "failed";
  return <span role={failed ? "alert" : "status"}>{message(view)}</span>;
}

/** The export button of the customer list: the file is written in the background and then downloaded. */
export function ExportCustomers({ start, status, query }: Readonly<ExportCustomersProps>) {
  const [job, setJob] = useState<{ jobId: string } | { error: string } | undefined>();
  const [busy, setBusy] = useState(false);

  async function begin() {
    setBusy(true);
    setJob(undefined);
    const started = await start(new URL(listHref(query), "http://list.local").search.slice(1)).catch(() => ({
      ok: false as const,
      error: "The export could not be started. Try again.",
    }));
    setJob(started.ok ? { jobId: started.jobId } : { error: started.error });
    setBusy(false);
  }

  return (
    <>
      <ToolbarButton disabled={busy} onClick={begin}>
        Export customers to CSV
      </ToolbarButton>
      {job && "jobId" in job ? <ExportJob key={job.jobId} jobId={job.jobId} status={status} /> : null}
      {job && "error" in job ? <span role="alert">{job.error}</span> : null}
    </>
  );
}
