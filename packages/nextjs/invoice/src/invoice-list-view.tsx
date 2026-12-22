import type { ReactNode } from "react";
import { GlassButton, ListTable } from "@invoice-builder/nextjs-app-shell";
import { isFiltered, type InvoiceListQuery, type InvoiceListRow } from "./list";
import { FilterForm, FilterSummary } from "./list-filters";
import { formatDay, STATUS_BADGES } from "./status";
import { formatMoney } from "./totals";

export interface InvoiceListItem extends InvoiceListRow {
  /** The customer's name, looked up by the page that composes the customer and invoice domains. */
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
  const { tone, label } = STATUS_BADGES[row.status];
  return (
    <tr>
      <th scope="row" data-label="Customer">
        <a href={`/invoices/${row.id}/edit`}>{row.customerName}</a>
      </th>
      <td data-label="Invoice number">{row.number ?? "—"}</td>
      <td data-label="Date">{formatDay(row.date)}</td>
      <td data-label="Total" className="ib-num">
        {formatMoney(row.totals.total, row.currency)}
      </td>
      <td data-label="Status">
        <span className={`ib-badge ib-badge--${tone}`}>{label}</span>
      </td>
    </tr>
  );
}

function InvoiceTable({ rows }: Readonly<{ rows: readonly InvoiceListItem[] }>) {
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">Invoices, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Customer</th>
          <th scope="col">Invoice number</th>
          <th scope="col">Date</th>
          <th scope="col" className="ib-num">
            Total
          </th>
          <th scope="col">Status</th>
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
  return (
    <section className="ib-empty">
      <h2>No invoices yet</h2>
      <p>Create an invoice to bill one of your customers.</p>
      <GlassButton href="/invoices/new" variant="accent">
        New invoice
      </GlassButton>
    </section>
  );
}

/** Presentational invoice list: it renders the rows the route composed, in the order given, and holds no rules. */
export function InvoiceList({ rows, total, query, actions }: Readonly<InvoiceListProps>) {
  if (total === 0) {
    return (
      <ListTable title="Invoices" actions={actions}>
        <NoInvoices />
      </ListTable>
    );
  }
  return (
    <ListTable title="Invoices" actions={actions} toolbar={<FilterForm query={query} />}>
      {isFiltered(query) ? <FilterSummary query={query} shown={rows.length} total={total} /> : null}
      {rows.length === 0 ? (
        <section className="ib-empty">
          <h2>No invoices match</h2>
          <p>Change the search or status, or clear the filters.</p>
        </section>
      ) : (
        <InvoiceTable rows={rows} />
      )}
    </ListTable>
  );
}
