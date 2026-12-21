import type { ReactNode } from "react";
import { GlassButton, ListTable } from "@invoice-builder/nextjs-app-shell";
import type { InvoiceListRow } from "./list";
import { formatDay, STATUS_BADGES } from "./status";
import { formatMoney } from "./totals";

export interface InvoiceListItem extends InvoiceListRow {
  /** The customer's name, looked up by the page that composes the customer and invoice domains. */
  customerName: string;
}

interface InvoiceListProps {
  rows: readonly InvoiceListItem[];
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

/** Presentational invoice list: it renders the rows the route composed, in the order given, and holds no rules. */
export function InvoiceList({ rows, actions }: Readonly<InvoiceListProps>) {
  return (
    <ListTable title="Invoices" actions={actions}>
      {rows.length === 0 ? (
        <section className="ib-empty">
          <h2>No invoices yet</h2>
          <p>Create an invoice to bill one of your customers.</p>
          <GlassButton href="/invoices/new" variant="accent">
            New invoice
          </GlassButton>
        </section>
      ) : (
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
      )}
    </ListTable>
  );
}
