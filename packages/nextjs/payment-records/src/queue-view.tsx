import { GlassButton, GlassInput, ListTable, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { formatDate, translator, type Language, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { formatMoney } from "@invoice-builder/nextjs-invoice";
import Link from "next/link";
import { QUEUE_MESSAGES } from "./messages/queue";

export const MAX_SEARCH_LENGTH = 100;

type QueueText = Translate<typeof QUEUE_MESSAGES.en>;

export interface QueueRow {
  id: string;
  date: Date;
  amount: number;
  currency: string;
  reference: string;
  payer: string;
}

const amountText = (row: QueueRow) => formatMoney(row.amount, row.currency, "code");

/** Rows whose payer, reference, date or amount holds the search text. */
export function searchRows(rows: readonly QueueRow[], q: string, language: Language = "en"): QueueRow[] {
  const needle = q.toLowerCase();
  return rows.filter((row) =>
    [row.payer, row.reference, formatDate(row.date, language), amountText(row)].some((text) => text.toLowerCase().includes(needle)),
  );
}

function RecordTable({ rows, language, t }: Readonly<{ rows: readonly QueueRow[]; language: Language; t: QueueText }>) {
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{t("caption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("date")}</th>
          <th scope="col">{t("payer")}</th>
          <th scope="col">{t("reference")}</th>
          <th scope="col" className="ib-num">{t("amount")}</th>
          <th scope="col">{t("state")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row" data-label={t("date")}>{formatDate(row.date, language)}</th>
            <td data-label={t("payer")}>{row.payer || "—"}</td>
            <td data-label={t("reference")}>{row.reference || "—"}</td>
            <td data-label={t("amount")} className="ib-num">{amountText(row)}</td>
            <td data-label={t("state")}>
              <span className="ib-badge ib-badge--warning">{t("toReview")}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SearchForm({ q, t }: Readonly<{ q: string; t: QueueText }>) {
  return (
    // Keyed by the search: the input is uncontrolled, so a client-side navigation must remount it.
    <form key={q} action="/payment-records" method="get" role="search" className="ib-search">
      <GlassInput
        id="q"
        aria-label={t("searchLabel")}
        name="q"
        type="search"
        defaultValue={q}
        maxLength={MAX_SEARCH_LENGTH}
        placeholder={t("searchPlaceholder")}
        autoComplete="off"
      />
      <GlassButton type="submit" variant="glass">{t("search")}</GlassButton>
    </form>
  );
}

function EmptyQueue({ t }: Readonly<{ t: QueueText }>) {
  return (
    <section className="ib-empty">
      <h2>{t("emptyTitle")}</h2>
      <p>{t("emptyHelp")}</p>
      <GlassButton href="/payment-records/import" variant="accent">
        {t("importRecords")}
      </GlassButton>
    </section>
  );
}

/** The review queue: the owner's imported records, searched by the text in the URL. */
export function ReviewQueue({ rows, q, language = "en" }: Readonly<{ rows: readonly QueueRow[]; q: string; language?: Language }>) {
  const t = translator(QUEUE_MESSAGES, { language });
  if (rows.length === 0) {
    return (
      <ListTable title={t("title")}>
        <EmptyQueue t={t} />
      </ListTable>
    );
  }
  const shown = searchRows(rows, q, language);
  return (
    <ListTable
      title={t("title")}
      actions={<ToolbarLink primary render={<Link href="/payment-records/import" />}>{t("importRecords")}</ToolbarLink>}
      toolbar={<SearchForm q={q} t={t} />}
    >
      {q ? (
        <p className="ib-list-summary">
          {t("showing", { shown: shown.length, total: rows.length })} <a href="/payment-records">{t("clear")}</a>
        </p>
      ) : null}
      {shown.length === 0 ? (
        <section className="ib-empty">
          <h2>{t("noMatchTitle")}</h2>
          <p>{t("noMatchHelp")}</p>
        </section>
      ) : (
        <RecordTable rows={shown} language={language} t={t} />
      )}
    </ListTable>
  );
}
