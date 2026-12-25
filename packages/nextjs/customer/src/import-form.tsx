"use client";

import { useActionState, useState } from "react";
import type { ImportState } from "./actions";
import { useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
import { ImportResult } from "./import-result";
import { SAMPLE_CSV_FILENAME, sampleCsvHref } from "./sample-csv";
import { localizeMessage } from "./localize";
import { FIELD_LABELS } from "./messages/fields";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { IMPORT_TEXT } from "./messages/import-form";
import { FIELD_NAMES } from "./validation";
import { GlassButton, GlassDropzone, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { MAX_IMPORT_BYTES } from "./import";

interface ImportFormProps {
  action: (state: ImportState, formData: FormData) => Promise<ImportState>;
  /** Reads the state of the import job the form started. */
  status: CsvJobStatusAction;
}

const CSV_ACCEPT = { "text/csv": [".csv"] };

/** An upload, mapping or job message in the reader's language. */
function useImportError() {
  const locale = useLocale();
  return (text: string) => localizeMessage(IMPORT_ERRORS, text, locale);
}

/** Follows one import job until the worker is done, then shows what it did. */
function ImportJob({ jobId, status }: Readonly<{ jobId: string; status: CsvJobStatusAction }>) {
  const view = useCsvJob(jobId, status);
  const t = useMessages(IMPORT_TEXT);
  const localized = useImportError();
  if (view === null || view?.status === "failed") {
    return (
      <p role="alert">
        {view?.failureMessage ? localized(view.failureMessage) : t("notFound")} <a href="/customers/import">{t("startAgain")}</a>
      </p>
    );
  }
  if (view?.status === "finished") {
    return <ImportResult created={view.created ?? 0} skipped={view.skipped ?? []} />;
  }
  return <output>{t("importing")}</output>;
}

type MapStepState = Extract<ImportState, { step: "map" }>;

/** Maps each uploaded CSV column to a customer field before starting the import job. */
function MapColumnsStep({
  state,
  formAction,
}: Readonly<{ state: MapStepState; formAction: (payload: FormData) => void }>) {
  const { csv, headers, mapping, error } = state;
  const t = useMessages(IMPORT_TEXT);
  const label = useMessages(FIELD_LABELS);
  const localized = useImportError();
  const options = [{ value: "", label: t("ignoreColumn") }, ...FIELD_NAMES.map((name) => ({ value: name, label: label(name) }))];
  const columns = headers.map((header, position) => ({ header, position, id: `map-${position}` }));
  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="csv" value={csv} />
      <h2>{t("mapTitle")}</h2>
      <p>{t("mapHint")}</p>
      {error ? <p role="alert">{localized(error)}</p> : null}
      {columns.map(({ id, header, position }) => (
        <GlassSelect
          key={id}
          label={header || t("column", { number: position + 1 })}
          options={options}
          id={id}
          name={id}
          defaultValue={mapping[position]}
        />
      ))}
      <div>
        <GlassButton type="submit" name="step" value="import">
          {t("submit")}
        </GlassButton>
      </div>
    </form>
  );
}

type UploadStepState = Extract<ImportState, { step: "upload" }> | undefined;

/** Takes the CSV file; a file turned away here replaces the server's earlier error, so one alert shows. */
function UploadStep({
  state,
  formAction,
}: Readonly<{ state: UploadStepState; formAction: (payload: FormData) => void }>) {
  const [rejected, setRejected] = useState(false);
  const t = useMessages(IMPORT_TEXT);
  const localized = useImportError();
  /** Why the upload step turns a file away before it is sent; the server checks again. */
  const rejections = {
    "file-invalid-type": t("wrongType"),
    "file-too-large": t("tooLarge", { max: MAX_IMPORT_BYTES / 1000 }),
    "too-many-files": t("tooMany"),
  };
  return (
    <form action={formAction} noValidate onSubmit={(event) => rejected && event.preventDefault()}>
      <input type="hidden" name="step" value="upload" />
      <GlassDropzone
        name="file"
        label={t("fileLabel")}
        accept={CSV_ACCEPT}
        maxSize={MAX_IMPORT_BYTES}
        messages={rejections}
        describedBy="import-help"
        onRejectionChange={setRejected}
      />
      <p id="import-help">{t("help")}</p>
      <p>
        <a href={sampleCsvHref()} download={SAMPLE_CSV_FILENAME}>
          {t("sample")}
        </a>
      </p>
      {state?.error && !rejected ? <p role="alert">{localized(state.error)}</p> : null}
      <GlassButton type="submit">{t("upload")}</GlassButton>
    </form>
  );
}

/** Upload, column mapping, and result of a customer CSV import, one step per screen. */
export function ImportForm({ action, status }: Readonly<ImportFormProps>) {
  const [state, formAction] = useActionState(action, undefined);

  if (state?.step === "job") {
    return <ImportJob jobId={state.jobId} status={status} />;
  }

  if (state?.step === "map") {
    return <MapColumnsStep state={state} formAction={formAction} />;
  }

  return <UploadStep state={state} formAction={formAction} />;
}
