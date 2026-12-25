"use client";

import { Toast, ToolbarButton } from "@invoice-builder/nextjs-app-shell";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useCallback, useEffect, useState } from "react";
import { isOpen, useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
import type { CsvJobView, StartResult } from "./csv-job-service";
import { exportFilename } from "./export";
import { listHref, type ListQuery } from "./list";
import { EXPORT_ERRORS, EXPORT_TEXT } from "./messages/export";
import { storedText } from "./problem";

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

/** A message of the button's own, or the English reason the service or the job gave. */
type Outcome =
  | { tone: "success"; key: "downloaded" }
  | { tone: "error"; key: "notFound" | "notStarted" | "failed" }
  | { tone: "error"; stored: string };

/** How a job that has stopped ended: `null` is a job that does not exist. */
function outcome(view: CsvJobView | null): Outcome {
  if (view === null) {
    return { tone: "error", key: "notFound" };
  }
  if (view.status === "failed") {
    return view.failureMessage ? { tone: "error", stored: view.failureMessage } : { tone: "error", key: "failed" };
  }
  return { tone: "success", key: "downloaded" };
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

/** The export button of the customer list: the file is written in the background and then downloaded. */
export function ExportCustomers({ start, status, query }: Readonly<ExportCustomersProps>) {
  const [jobId, setJobId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Outcome | undefined>();

  const locale = useLocale();
  const t = useMessages(EXPORT_TEXT);
  const worded = (result: Outcome) =>
    "stored" in result ? storedText([EXPORT_ERRORS], result.stored, locale) : t(result.key);

  const finish = useCallback((result: Outcome) => {
    setJobId(undefined);
    setBusy(false);
    setToast(result);
  }, []);

  async function begin() {
    setBusy(true);
    setToast(undefined);
    const started = await start(new URL(listHref(query), "http://list.local").search.slice(1)).catch(() => null);
    if (started?.ok) {
      setJobId(started.jobId);
    } else {
      finish(started ? { tone: "error", stored: started.error } : { tone: "error", key: "notStarted" });
    }
  }

  return (
    <>
      <ToolbarButton loading={busy} onClick={begin}>
        {t("button")}
      </ToolbarButton>
      {jobId ? <ExportJob key={jobId} jobId={jobId} status={status} onDone={finish} /> : null}
      {toast ? (
        <Toast tone={toast.tone} onDismiss={() => setToast(undefined)}>
          {worded(toast)}
        </Toast>
      ) : null}
    </>
  );
}
