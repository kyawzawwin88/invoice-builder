"use client";

import { useActionState, useState } from "react";
import { GlassButton, GlassDropzone, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { CURRENCIES, MAX_IMPORT_BYTES, useCsvJob } from "@invoice-builder/nextjs-customer/views";
import type { ImportState, PaymentRecordActions } from "./actions";
import { DATE_FORMATS, FIELD_LABELS, PAYMENT_FIELDS } from "./fields";
import { focusOnMount, ImportResult } from "./import-result";

const FIELD_OPTIONS = [
  { value: "", label: "Ignore this column" },
  ...PAYMENT_FIELDS.map((name) => ({ value: name, label: FIELD_LABELS[name] })),
];
const FORMAT_OPTIONS = [{ value: "", label: "Choose a date format" }, ...DATE_FORMATS.map((value) => ({ value, label: value }))];
const CURRENCY_OPTIONS = [{ value: "", label: "Choose a currency" }, ...CURRENCIES.map((value) => ({ value, label: value }))];

const CSV_ACCEPT = { "text/csv": [".csv"] };

const REJECTIONS = {
  "file-invalid-type": "Choose a CSV file (.csv).",
  "file-too-large": `The file is larger than ${MAX_IMPORT_BYTES / 1000} KB. Split it into smaller files.`,
  "too-many-files": "Choose one CSV file.",
};

type StatusAction = PaymentRecordActions["paymentImportStatus"];
type FormAction = (payload: FormData) => void;

/** Follows one import until the worker's answer is stored, then shows what it did. */
function ImportJob({ jobId, status }: Readonly<{ jobId: string; status: StatusAction }>) {
  const view = useCsvJob(jobId, status);
  if (view === null || view?.status === "failed") {
    return (
      <p role="alert">
        {view?.failureMessage ?? "The import could not be found."} <a href="/payment-records/import">Start again</a>
      </p>
    );
  }
  if (view?.status === "finished") {
    return <ImportResult created={view.created ?? 0} skipped={view.skipped ?? []} />;
  }
  return <output>Importing payment records. This page updates when the import is done.</output>;
}

type MapState = Extract<ImportState, { step: "map" }>;

/** Maps each column to a record field, and says how to read dates and blank currencies. */
function MapStep({ state, formAction }: Readonly<{ state: MapState; formAction: FormAction }>) {
  const { csv, headers, mapping, dateFormat, currency, error } = state;
  const columns = headers.map((header, position) => ({ header, position, id: `map-${position}` }));
  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="csv" value={csv} />
      <h2 ref={focusOnMount} tabIndex={-1}>
        Map columns
      </h2>
      <p>
        Choose the field for each column of your file. Date and amount are required. Amounts use a dot for decimals;
        commas may separate thousands.
      </p>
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
      <GlassSelect label="Date format" options={FORMAT_OPTIONS} id="dateFormat" name="dateFormat" defaultValue={dateFormat} />
      <GlassSelect
        label="Currency for rows without one"
        options={CURRENCY_OPTIONS}
        id="currency"
        name="currency"
        defaultValue={currency}
      />
      <div>
        <GlassButton type="submit" name="step" value="import">
          Import records
        </GlassButton>
      </div>
    </form>
  );
}

type UploadState = Extract<ImportState, { step: "upload" }> | undefined;

/** Takes the CSV file; a file turned away here replaces the server's earlier error, so one alert shows. */
function UploadStep({ state, formAction }: Readonly<{ state: UploadState; formAction: FormAction }>) {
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
        The first row must hold column names. Up to 1,000 records and 500 KB. Records you have already imported are
        skipped.
      </p>
      {state?.error && !rejected ? <p role="alert">{state.error}</p> : null}
      <GlassButton type="submit">Upload</GlassButton>
    </form>
  );
}

/** Upload, column mapping, and result of a payment record import, one step per screen. */
export function ImportForm({ action, status }: Readonly<{ action: PaymentRecordActions["importPaymentRecords"]; status: StatusAction }>) {
  const [state, formAction] = useActionState(action, undefined);

  if (state?.step === "job") {
    return <ImportJob jobId={state.jobId} status={status} />;
  }
  if (state?.step === "map") {
    return <MapStep state={state} formAction={formAction} />;
  }
  return <UploadStep state={state} formAction={formAction} />;
}
