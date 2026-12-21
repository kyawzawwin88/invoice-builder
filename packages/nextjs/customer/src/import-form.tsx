"use client";

import { useActionState, useState } from "react";
import type { ImportState } from "./actions";
import { useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
import { ImportResult } from "./import-result";
import { SAMPLE_CSV_FILENAME, sampleCsvHref } from "./sample-csv";
import { FIELD_NAMES, LABELS } from "./validation";
import { GlassButton, GlassDropzone, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { MAX_IMPORT_BYTES } from "./import";

const FIELD_OPTIONS = [
  { value: "", label: "Ignore this column" },
  ...FIELD_NAMES.map((name) => ({ value: name, label: LABELS[name] })),
];

interface ImportFormProps {
  action: (state: ImportState, formData: FormData) => Promise<ImportState>;
  /** Reads the state of the import job the form started. */
  status: CsvJobStatusAction;
}

const CSV_ACCEPT = { "text/csv": [".csv"] };

/** Why the upload step turns a file away before it is sent; the server checks again. */
const REJECTIONS = {
  "file-invalid-type": "Choose a CSV file (.csv).",
  "file-too-large": `The file is larger than ${MAX_IMPORT_BYTES / 1000} KB. Split it into smaller files.`,
  "too-many-files": "Choose one CSV file.",
};

/** Follows one import job until the worker is done, then shows what it did. */
function ImportJob({ jobId, status }: Readonly<{ jobId: string; status: CsvJobStatusAction }>) {
  const view = useCsvJob(jobId, status);
  if (view === null || view?.status === "failed") {
    return (
      <p role="alert">
        {view?.failureMessage ?? "The import could not be found."} <a href="/customers/import">Start again</a>
      </p>
    );
  }
  if (view?.status === "finished") {
    return <ImportResult created={view.created ?? 0} skipped={view.skipped ?? []} />;
  }
  return <output>Importing customers. This page updates when the import is done.</output>;
}

type MapStepState = Extract<ImportState, { step: "map" }>;

/** Maps each uploaded CSV column to a customer field before starting the import job. */
function MapColumnsStep({
  state,
  formAction,
}: Readonly<{ state: MapStepState; formAction: (payload: FormData) => void }>) {
  const { csv, headers, mapping, error } = state;
  const columns = headers.map((header, position) => ({ header, position, id: `map-${position}` }));
  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="csv" value={csv} />
      <h2>Map columns</h2>
      <p>Choose the customer field for each column of your file. Name, billing email, address line 1, and country are required.</p>
      {error ? <p role="alert">{error}</p> : null}
      {columns.map(({ id, header, position }) => (
        <GlassSelect
          key={id}
          label={header || `Column ${position + 1}`}
          options={FIELD_OPTIONS}
          id={id}
          name={id}
          defaultValue={mapping[position]}
        />
      ))}
      <div>
        <GlassButton type="submit" name="step" value="import">
          Import customers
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
  return (
    <form action={formAction} noValidate onSubmit={(event) => rejected && event.preventDefault()}>
      <input type="hidden" name="step" value="upload" />
      <GlassDropzone
        name="file"
        label="CSV file"
        accept={CSV_ACCEPT}
        maxSize={MAX_IMPORT_BYTES}
        messages={REJECTIONS}
        describedBy="import-help"
        onRejectionChange={setRejected}
      />
      <p id="import-help">
        The first row must hold column names. Up to 1,000 customers and 500 KB. Rows that match an existing customer
        are skipped.
      </p>
      <p>
        <a href={sampleCsvHref()} download={SAMPLE_CSV_FILENAME}>
          Download sample CSV
        </a>
      </p>
      {state?.error && !rejected ? <p role="alert">{state.error}</p> : null}
      <GlassButton type="submit">Upload</GlassButton>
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
