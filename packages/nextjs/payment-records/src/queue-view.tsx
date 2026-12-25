import { GlassButton, GlassInput, ListTable, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { formatDay, formatMoney } from "@invoice-builder/nextjs-invoice";
import Link from "next/link";

export const MAX_SEARCH_LENGTH = 100;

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
export function searchRows(rows: readonly QueueRow[], q: string): QueueRow[] {
  const needle = q.toLowerCase();
  return rows.filter((row) =>
    [row.payer, row.reference, formatDay(row.date), amountText(row)].some((text) => text.toLowerCase().includes(needle)),
  );
}

function RecordTable({ rows }: Readonly<{ rows: readonly QueueRow[] }>) {
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">Payment records to review, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Payer</th>
          <th scope="col">Reference</th>
          <th scope="col" className="ib-num">Amount</th>
          <th scope="col">State</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row" data-label="Date">{formatDay(row.date)}</th>
            <td data-label="Payer">{row.payer || "—"}</td>
            <td data-label="Reference">{row.reference || "—"}</td>
            <td data-label="Amount" className="ib-num">{amountText(row)}</td>
            <td data-label="State">
              <span className="ib-badge ib-badge--warning">To review</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SearchForm({ q }: Readonly<{ q: string }>) {
  return (
    // Keyed by the search: the input is uncontrolled, so a client-side navigation must remount it.
    <form key={q} action="/payment-records" method="get" role="search" className="ib-search">
      <GlassInput
        id="q"
        aria-label="Search payment records"
        name="q"
        type="search"
        defaultValue={q}
        maxLength={MAX_SEARCH_LENGTH}
        placeholder="Search payer, reference or amount"
        autoComplete="off"
      />
      <GlassButton type="submit" variant="glass">Search</GlassButton>
    </form>
  );
}

function EmptyQueue() {
  return (
    <section className="ib-empty">
      <h2>No payment records yet</h2>
      <p>Import a CSV file of bank or payment records to review them here.</p>
      <GlassButton href="/payment-records/import" variant="accent">
        Import records
      </GlassButton>
    </section>
  );
}

/** The review queue: the owner's imported records, searched by the text in the URL. */
export function ReviewQueue({ rows, q }: Readonly<{ rows: readonly QueueRow[]; q: string }>) {
  if (rows.length === 0) {
    return (
      <ListTable title="Payment records">
        <EmptyQueue />
      </ListTable>
    );
  }
  const shown = searchRows(rows, q);
  return (
    <ListTable
      title="Payment records"
      actions={<ToolbarLink primary render={<Link href="/payment-records/import" />}>Import records</ToolbarLink>}
      toolbar={<SearchForm q={q} />}
    >
      {q ? (
        <p className="ib-list-summary">
          Showing {shown.length} of {rows.length} <a href="/payment-records">Clear filters</a>
        </p>
      ) : null}
      {shown.length === 0 ? (
        <section className="ib-empty">
          <h2>No records match</h2>
          <p>Change the search, or clear the filters.</p>
        </section>
      ) : (
        <RecordTable rows={shown} />
      )}
    </ListTable>
  );
}
