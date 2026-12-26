import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { IMPORT_RESULT_MESSAGES } from "./messages/import-result";
import { STORED_MESSAGES } from "./messages/stored";
import type { SkippedRow } from "./rows";

/** Moves focus to a heading that appears in place of the control just used, so it is announced. */
export const focusOnMount = (heading: HTMLHeadingElement | null) => heading?.focus();

function SkippedTable({ rows }: Readonly<{ rows: readonly SkippedRow[] }>) {
  const t = useMessages(IMPORT_RESULT_MESSAGES);
  const { language } = useLocale();
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{t("caption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("row")}</th>
          <th scope="col">{t("reason")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ row, reasons }) => (
          <tr key={row}>
            <th scope="row" data-label={t("row")}>{row}</th>
            <td data-label={t("reason")}>{reasons.map((reason) => translateStored(STORED_MESSAGES, language, reason)).join("; ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What an import did: how many records were added and why each other row was not. */
export function ImportResult({ created, skipped }: Readonly<{ created: number; skipped: readonly SkippedRow[] }>) {
  const t = useMessages(IMPORT_RESULT_MESSAGES);
  return (
    <section aria-labelledby="import-result">
      <h2 id="import-result" ref={focusOnMount} tabIndex={-1}>
        {t(created === 1 ? "importedOne" : "importedMany", { count: created })}
      </h2>
      {skipped.length === 0 ? (
        <p>{t("all")}</p>
      ) : (
        <>
          <p>{t(skipped.length === 1 ? "skippedOne" : "skippedMany", { count: skipped.length })}</p>
          <SkippedTable rows={skipped} />
        </>
      )}
      <p>
        <a href="/payment-records">{t("toQueue")}</a>
      </p>
    </section>
  );
}
