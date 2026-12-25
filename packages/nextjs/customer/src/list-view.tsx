import type { ReactNode } from "react";
import { ListTable, SortableHeader } from "@invoice-builder/nextjs-app-shell";
import { formatDate, translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import {
  clearFilters,
  listHref,
  sortHref,
  type CustomerRow,
  type ListQuery,
  type SortKey,
} from "./list";
import { ListFilters, ListSummary, SearchForm } from "./list-filters";
import { LIST_TEXT } from "./messages/list";

interface CustomerListProps {
  /** The language and term of the request; the page reads them. */
  locale: Required<Locale>;
  rows: readonly CustomerRow[];
  /** How many customers the user has before searching. */
  total: number;
  /** How many archived customers exist, shown or not. */
  archivedCount: number;
  /** How many of `total` are late payers, whatever the search. */
  lateCount?: number;
  query: ListQuery;
  /** Action links shown beside the title, composed by the route. */
  actions?: ReactNode;
}

interface SortHeaderProps {
  query: ListQuery;
  sortKey: SortKey;
  label: string;
  numeric?: boolean;
}

function SortHeader({ query, sortKey, label, numeric }: Readonly<SortHeaderProps>) {
  return (
    <SortableHeader
      label={label}
      numeric={numeric}
      href={sortHref(query, sortKey)}
      direction={query.sort === sortKey ? query.dir : undefined}
    />
  );
}

function NoMatches({ query, locale }: Readonly<{ query: ListQuery; locale: Required<Locale> }>) {
  const t = translator(LIST_TEXT, locale);
  const filters = [
    query.q ? t("matchQuery", { query: query.q }) : "",
    query.tag ? t("matchTag", { tag: query.tag }) : "",
    query.late ? t("matchLate") : "",
  ].join("");
  return (
    <section className="ib-empty">
      <h2>{t("noMatchTitle")}</h2>
      <p>{t("noMatch", { filters })}</p>
      <p>
        <a href={listHref(clearFilters(query))}>{t("clearSearch")}</a>
      </p>
    </section>
  );
}

function CustomerRowView({ row, query, locale }: Readonly<{ row: CustomerRow; query: ListQuery; locale: Required<Locale> }>) {
  const t = translator(LIST_TEXT, locale);
  const { language } = locale;
  return (
    <tr>
      <th scope="row" data-label={t("name")}>
        <div className="ib-name-cell">
          <a href={`/customers/${row.id}`}>{row.name}</a>
          {row.archived ? <span className="ib-badge ib-badge--neutral">{t("archived")}</span> : null}
          {row.latePayer ? <span className="ib-badge ib-badge--critical">{t("latePayer")}</span> : null}
          {(row.tags ?? []).map((tag) => (
            <a key={tag} href={listHref({ ...query, tag })} className="ib-tag">
              {tag}
            </a>
          ))}
        </div>
      </th>
      <td data-label={t("email")}>
        {row.billingEmail ? <a href={`mailto:${row.billingEmail}`}>{row.billingEmail}</a> : t("noEmail")}
      </td>
      <td data-label={t("outstanding")} className="ib-num">
        {row.outstanding.map((total) => (
          <div key={total.currency}>{total.text}</div>
        ))}
      </td>
      <td data-label={t("lastInvoice")}>{row.lastInvoiceAt ? formatDate(row.lastInvoiceAt, language) : t("noInvoices")}</td>
    </tr>
  );
}

function CustomerTable({
  rows,
  total,
  query,
  locale,
}: Readonly<{ rows: readonly CustomerRow[]; total: number; query: ListQuery; locale: Required<Locale> }>) {
  const t = translator(LIST_TEXT, locale);
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{t("caption", { shown: rows.length, total })}</caption>
      <thead>
        <tr>
          <SortHeader query={query} sortKey="name" label={t("name")} />
          <th scope="col">{t("email")}</th>
          <SortHeader query={query} sortKey="outstanding" label={t("outstanding")} numeric />
          <SortHeader query={query} sortKey="lastInvoice" label={t("lastInvoice")} />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <CustomerRowView key={row.id} row={row} query={query} locale={locale} />
        ))}
      </tbody>
    </table>
  );
}

/** Presentational customer list: it renders what the route composed and holds no rules. */
export function CustomerList({ rows, total, archivedCount, lateCount = 0, query, actions, locale }: Readonly<CustomerListProps>) {
  const t = translator(LIST_TEXT, locale);
  const filters = <ListFilters locale={locale} query={query} total={total} lateCount={lateCount} archivedCount={archivedCount} />;
  if (total === 0) {
    return (
      <ListTable title={t("title")} actions={actions}>
        <section className="ib-empty">
          <h2>{t("noneTitle")}</h2>
          <p>{t("noneHint")}</p>
          <p>
            <a href="/customers/new">{t("addFirst")}</a>
          </p>
          {filters}
        </section>
      </ListTable>
    );
  }
  return (
    <ListTable
      title={t("title")}
      actions={actions}
      toolbar={
        <>
          <SearchForm query={query} locale={locale} />
          {filters}
        </>
      }
    >
      {rows.length === 0 ? (
        <NoMatches query={query} locale={locale} />
      ) : (
        <>
          <ListSummary query={query} shown={rows.length} total={total} locale={locale} />
          <CustomerTable rows={rows} total={total} query={query} locale={locale} />
        </>
      )}
    </ListTable>
  );
}
