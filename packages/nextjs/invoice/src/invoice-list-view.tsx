"use client";

import type { ReactNode } from "react";
import { GlassButton, ListTable } from "@invoice-builder/nextjs-app-shell";
import { isFiltered, type InvoiceListQuery, type InvoiceListRow } from "./list";
import { FilterForm, FilterSummary } from "./list-filters";
import { formatDay } from "./status";
import { StatusBadges } from "./status-badges";
import { formatMoney } from "./totals";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { LIST_MESSAGES } from "./messages/list";

export interface InvoiceListItem extends InvoiceListRow {
  /** The name as issued, else looked up by the page that composes the customer and invoice domains. */
  customerName: string;
}

interface InvoiceListProps {
  /** The invoices that match the query. */
  rows: readonly InvoiceListItem[];
  /** How many invoices the user has before filtering. */
  total: number;
  query: InvoiceListQuery;
  /** Action links shown beside the title, composed by the route. */
  actions?: ReactNode;
}

function Row({ row }: Readonly<{ row: InvoiceListItem }>) {
  const t = useMessages(LIST_MESSAGES);
  const { language } = useLocale();
  return (
    <tr>
      <th scope="row" data-label={t("term")}>
        <a href={`/invoices/${row.id}`}>{row.customerName}</a>
      </th>
      <td data-label={t("number")}>{row.number ?? "—"}</td>
      <td data-label={t("date")}>{formatDay(row.date, language)}</td>
      <td data-label={t("total")} className="ib-num">
        {formatMoney(row.totals.total, row.currency)}
      </td>
      <td data-label={t("status")}>
        <StatusBadges status={row.status} paymentStatus={row.paymentStatus} />
      </td>
    </tr>
  );
}

function InvoiceTable({ rows }: Readonly<{ rows: readonly InvoiceListItem[] }>) {
  const t = useMessages(LIST_MESSAGES);
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{t("caption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("term")}</th>
          <th scope="col">{t("number")}</th>
          <th scope="col">{t("date")}</th>
          <th scope="col" className="ib-num">
            {t("total")}
          </th>
          <th scope="col">{t("status")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Row key={row.id} row={row} />
        ))}
      </tbody>
    </table>
  );
}

function NoInvoices() {
  const t = useMessages(LIST_MESSAGES);
  return (
    <section className="ib-empty">
      <h2>{t("emptyTitle")}</h2>
      <p>{t("emptyText")}</p>
      <GlassButton href="/invoices/new" variant="accent">
        {t("create")}
      </GlassButton>
    </section>
  );
}

/** Presentational invoice list: it renders the rows the route composed, in the order given, and holds no rules. */
export function InvoiceList({ rows, total, query, actions }: Readonly<InvoiceListProps>) {
  const t = useMessages(LIST_MESSAGES);
  if (total === 0) {
    return (
      <ListTable title={t("title")} actions={actions}>
        <NoInvoices />
      </ListTable>
    );
  }
  return (
    <ListTable title={t("title")} actions={actions} toolbar={<FilterForm query={query} />}>
      {isFiltered(query) ? <FilterSummary query={query} shown={rows.length} total={total} /> : null}
      {rows.length === 0 ? (
        <section className="ib-empty">
          <h2>{t("noMatchTitle")}</h2>
          <p>{t("noMatchText")}</p>
        </section>
      ) : (
        <InvoiceTable rows={rows} />
      )}
    </ListTable>
  );
}
