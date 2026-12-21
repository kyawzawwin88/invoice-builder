"use client";

import { useActionState } from "react";
import type { ImportState } from "./actions";
import { useCsvJob, type CsvJobStatusAction } from "./csv-job-poller";
import { ImportResult } from "./import-result";
import { SAMPLE_CSV_FILENAME, sampleCsvHref } from "./sample-csv";
import { FIELD_NAMES, LABELS } from "./validation";
import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";

const FIELD_OPTIONS = [
  { value: "", label: "Ignore this column" },
  ...FIELD_NAMES.map((name) => ({ value: name, label: LABELS[name] })),
];

interface ImportFormProps {
  action: (state: ImportState, formData: FormData) => Promise<ImportState>;
  /** Reads the state of the import job the form started. */
  status: CsvJobStatusAction;
}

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

/** Upload, column mapping, and result of a customer CSV import, one step per screen. */
export function ImportForm({ action, status }: Readonly<ImportFormProps>) {
  const [state, formAction] = useActionState(action, undefined);

  if (state?.step === "job") {
    return <ImportJob jobId={state.jobId} status={status} />;
  }

  if (state?.step === "map") {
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

  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="step" value="upload" />
      <label htmlFor="import-file">CSV file</label>
      <GlassInput id="import-file" name="file" type="file" accept=".csv,text/csv" aria-describedby="import-help" />
      <p id="import-help">
        The first row must hold column names. Up to 1,000 customers and 500 KB. Rows that match an existing customer
        are skipped.
      </p>
      <p>
        <a href={sampleCsvHref()} download={SAMPLE_CSV_FILENAME}>
          Download sample CSV
        </a>
      </p>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      <GlassButton type="submit">Upload</GlassButton>
    </form>
  );
}
