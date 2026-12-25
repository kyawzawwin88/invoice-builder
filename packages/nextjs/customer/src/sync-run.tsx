"use client";

import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { localizeMessage } from "./localize";
import { FIELD_ERRORS } from "./messages/field-errors";
import { FIELD_LABELS } from "./messages/fields";
import { SYNC_ERRORS } from "./messages/sync-errors";
import { RUN_TEXT } from "./messages/sync-run";
import type { RunDoc } from "./sync-store";

const STATUS_TONES: Record<RunDoc["status"], string> = { succeeded: "success", partial: "warning", failed: "critical" };

const when = (date: Date) => new Date(date).toISOString().replace("T", " ").slice(0, 16) + " UTC";

function Counts({ counts }: Readonly<{ counts: RunDoc["counts"] }>) {
  const t = useMessages(RUN_TEXT);
  const conflicts = t(counts.conflicts === 1 ? "conflictOne" : "conflictMany", { count: counts.conflicts });
  return <p>{t("counts", { ...counts, conflicts })}</p>;
}

function Conflicts({ conflicts }: Readonly<{ conflicts: RunDoc["conflicts"] }>) {
  const t = useMessages(RUN_TEXT);
  const label = useMessages(FIELD_LABELS);
  return (
    <table className="ib-table">
      <caption>{t("conflictsCaption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("customer")}</th>
          <th scope="col">{t("field")}</th>
          <th scope="col">{t("yourValue")}</th>
          <th scope="col">{t("providerValue")}</th>
        </tr>
      </thead>
      <tbody>
        {conflicts.map((conflict) => (
          <tr key={`${conflict.externalId}-${conflict.field}`}>
            <th scope="row" data-label={t("customer")}>{conflict.customerName}</th>
            <td data-label={t("field")}>{label(conflict.field)}</td>
            <td data-label={t("yourValue")}>{conflict.local || t("empty")}</td>
            <td data-label={t("providerValue")}>{conflict.provider || t("empty")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A stored sync message, or the reasons a record was refused, in the reader's language. */
function useRunMessage() {
  const locale = useLocale();
  return (text: string) => localizeMessage([FIELD_ERRORS, SYNC_ERRORS], text, locale);
}

function Failures({ errors }: Readonly<{ errors: RunDoc["errors"] }>) {
  const t = useMessages(RUN_TEXT);
  const localized = useRunMessage();
  return (
    <table className="ib-table">
      <caption>{t("failedCaption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("record")}</th>
          <th scope="col">{t("reason")}</th>
        </tr>
      </thead>
      <tbody>
        {errors.map((error) => (
          <tr key={error.externalId}>
            <th scope="row" data-label={t("record")}>{error.name === RUN_TEXT.en.unknown ? t("unknown") : error.name}</th>
            <td data-label={t("reason")}>{localized(error.message)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Run({ run }: Readonly<{ run: RunDoc }>) {
  const t = useMessages(RUN_TEXT);
  const localized = useRunMessage();
  return (
    <section aria-label={t("title")}>
      <h4>{t("title")}</h4>
      <p>
        <span className={`ib-badge ib-badge--${STATUS_TONES[run.status]}`}>{t(run.status)}</span>{" "}
        {when(run.finishedAt)}
      </p>
      {run.message ? <p role="alert">{localized(run.message)}</p> : null}
      <Counts counts={run.counts} />
      {run.conflicts.length > 0 ? <Conflicts conflicts={run.conflicts} /> : null}
      {run.errors.length > 0 ? <Failures errors={run.errors} /> : null}
    </section>
  );
}
