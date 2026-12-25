"use client";

import { useActionState, useState } from "react";
import { translateStored, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { GlassButton, GlassDropzone, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { CURRENCIES, MAX_IMPORT_BYTES, useCsvJob } from "@invoice-builder/nextjs-customer/views";
import type { ImportState, PaymentRecordActions } from "./actions";
import { DATE_FORMATS, PAYMENT_FIELDS } from "./fields";
import { focusOnMount, ImportResult } from "./import-result";
import { IMPORT_FORM_MESSAGES } from "./messages/import-form";
import { STORED_MESSAGES } from "./messages/stored";

const CSV_ACCEPT = { "text/csv": [".csv"] };

type FormText = Translate<typeof IMPORT_FORM_MESSAGES.en>;

const fieldOptions = (t: FormText) => [{ value: "", label: t("ignore") }, ...PAYMENT_FIELDS.map((name) => ({ value: name, label: t(name) }))];
const formatOptions = (t: FormText) => [{ value: "", label: t("chooseFormat") }, ...DATE_FORMATS.map((value) => ({ value, label: value }))];
const currencyOptions = (t: FormText) => [{ value: "", label: t("chooseCurrency") }, ...CURRENCIES.map((value) => ({ value, label: value }))];
const rejections = (t: FormText) => ({
  "file-invalid-type": t("wrongType"),
  "file-too-large": t("tooLarge", { max: MAX_IMPORT_BYTES / 1000 }),
  "too-many-files": t("tooMany"),
});

type StatusAction = PaymentRecordActions["paymentImportStatus"];
type FormAction = (payload: FormData) => void;

/** Follows one import until the worker's answer is stored, then shows what it did. */
function ImportJob({ jobId, status }: Readonly<{ jobId: string; status: StatusAction }>) {
  const view = useCsvJob(jobId, status);
  const t = useMessages(IMPORT_FORM_MESSAGES);
  const { language } = useLocale();
  if (view === null || view?.status === "failed") {
    return (
      <p role="alert">
        {view?.failureMessage ? translateStored(STORED_MESSAGES, language, view.failureMessage) : t("notFound")}{" "}
        <a href="/payment-records/import">{t("startAgain")}</a>
      </p>
    );
  }
  if (view?.status === "finished") {
    return <ImportResult created={view.created ?? 0} skipped={view.skipped ?? []} />;
  }
  return <output>{t("importing")}</output>;
}

type MapState = Extract<ImportState, { step: "map" }>;

/** Maps each column to a record field, and says how to read dates and blank currencies. */
function MapStep({ state, formAction }: Readonly<{ state: MapState; formAction: FormAction }>) {
  const { csv, headers, mapping, dateFormat, currency, error } = state;
  const t = useMessages(IMPORT_FORM_MESSAGES);
  const columns = headers.map((header, position) => ({ header, position, id: `map-${position}` }));
  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="csv" value={csv} />
      <h2 ref={focusOnMount} tabIndex={-1}>
        {t("mapTitle")}
      </h2>
      <p>{t("mapHelp")}</p>
      {error ? <p role="alert">{error}</p> : null}
      {columns.map(({ id, header, position }) => (
        <GlassSelect
          key={id}
          label={header || t("column", { position: position + 1 })}
          options={fieldOptions(t)}
          id={id}
          name={id}
          defaultValue={mapping[position]}
        />
      ))}
      <GlassSelect label={t("dateFormat")} options={formatOptions(t)} id="dateFormat" name="dateFormat" defaultValue={dateFormat} />
      <GlassSelect
        label={t("defaultCurrency")}
        options={currencyOptions(t)}
        id="currency"
        name="currency"
        defaultValue={currency}
      />
      <div>
        <GlassButton type="submit" name="step" value="import">
          {t("importRecords")}
        </GlassButton>
      </div>
    </form>
  );
}

type UploadState = Extract<ImportState, { step: "upload" }> | undefined;

/** Takes the CSV file; a file turned away here replaces the server's earlier error, so one alert shows. */
function UploadStep({ state, formAction }: Readonly<{ state: UploadState; formAction: FormAction }>) {
  const [rejected, setRejected] = useState(false);
  const t = useMessages(IMPORT_FORM_MESSAGES);
  return (
    <form action={formAction} noValidate onSubmit={(event) => rejected && event.preventDefault()}>
      <input type="hidden" name="step" value="upload" />
      <GlassDropzone
        name="file"
        label={t("file")}
        accept={CSV_ACCEPT}
        maxSize={MAX_IMPORT_BYTES}
        messages={rejections(t)}
        describedBy="import-help"
        onRejectionChange={setRejected}
      />
      <p id="import-help">{t("fileHelp")}</p>
      {state?.error && !rejected ? <p role="alert">{state.error}</p> : null}
      <GlassButton type="submit">{t("upload")}</GlassButton>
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
