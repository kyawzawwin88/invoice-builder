"use client";

import { Toast, ToolbarButton } from "@invoice-builder/nextjs-app-shell";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useCallback, useEffect, useState } from "react";
import { isOpen, useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
import type { CsvJobView, StartResult } from "./csv-job-service";
import { exportFilename } from "./export";
import { listHref, type ListQuery } from "./list";
import { localizeMessage } from "./localize";
import { EXPORT_ERRORS, EXPORT_TEXT } from "./messages/export";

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

/** The English outcome; the Toast puts it in the reader's language. */
type Outcome = { tone: "success" | "error"; text: string };

/** The Toast text for a job that has stopped: `null` is a job that does not exist. */
function outcome(view: CsvJobView | null): Outcome {
  if (view === null) {
    return { tone: "error", text: EXPORT_TEXT.en.notFound };
  }
  if (view.status === "failed") {
    return { tone: "error", text: view.failureMessage ?? EXPORT_ERRORS.en.exportFailed };
  }
  return { tone: "success", text: EXPORT_TEXT.en.downloaded };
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
  const localized = (text: string) => localizeMessage([EXPORT_TEXT, EXPORT_ERRORS], text, locale);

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
      error: EXPORT_ERRORS.en.exportNotStarted,
    }));
    if (started.ok) {
      setJobId(started.jobId);
    } else {
      finish({ tone: "error", text: started.error });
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
          {localized(toast.text)}
        </Toast>
      ) : null}
    </>
  );
}
