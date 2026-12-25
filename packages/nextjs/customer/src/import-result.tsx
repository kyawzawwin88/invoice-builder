import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { reportCsv, type ImportRow } from "./import";
import { localizeMessage } from "./localize";
import { FIELD_ERRORS } from "./messages/field-errors";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { RESULT_TEXT } from "./messages/import-result";

const STATUS_TONES: Record<ImportRow["status"], string> = {
  valid: "success",
  invalid: "critical",
  duplicate: "warning",
  limit: "warning",
};

function RowsTable({ rows, caption }: Readonly<{ rows: readonly ImportRow[]; caption: string }>) {
  const t = useMessages(RESULT_TEXT);
  const locale = useLocale();
  const reason = (text: string) => localizeMessage([FIELD_ERRORS, IMPORT_ERRORS], text, locale);
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{t("row")}</th>
          <th scope="col">{t("name")}</th>
          <th scope="col">{t("status")}</th>
          <th scope="col">{t("reason")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => (
          <tr key={item.row}>
            <th scope="row" data-label={t("row")}>{item.row}</th>
            <td data-label={t("name")}>{item.name || t("noName")}</td>
            <td data-label={t("status")}>
              <span className={`ib-badge ib-badge--${STATUS_TONES[item.status]}`}>{t(item.status)}</span>
            </td>
            <td data-label={t("reason")}>{item.reasons.map(reason).join("; ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What an import did: how many customers were created and which rows were skipped, with a report to download. */
export function ImportResult({ created, skipped }: Readonly<{ created: number; skipped: readonly ImportRow[] }>) {
  const t = useMessages(RESULT_TEXT);
  return (
    <section aria-labelledby="import-result">
      <h2 id="import-result" tabIndex={-1}>
        {t(created === 1 ? "importedOne" : "importedMany", { count: created })}
      </h2>
      {skipped.length === 0 ? (
        <p>{t("everyRow")}</p>
      ) : (
        <>
          <p>
            {t(skipped.length === 1 ? "skippedOne" : "skippedMany", { count: skipped.length })}{" "}
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(reportCsv(skipped))}`}
              download="customer-import-errors.csv"
            >
              {t("report")}
            </a>
          </p>
          <RowsTable rows={skipped} caption={t("caption")} />
        </>
      )}
      <p>
        <a href="/customers">{t("back")}</a>
      </p>
    </section>
  );
}
