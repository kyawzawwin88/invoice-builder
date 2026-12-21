import { GlassButton } from "@invoice-builder/nextjs-app-shell";
import { formatDay, formatMoney, openInvoicesOf, STATUS_BADGES, totalsOf, type InvoiceRow } from "./status";

interface CustomerInvoicesProps {
  invoices: readonly InvoiceRow[];
  /** The customer's default currency, which the totals are shown in. */
  currency: string;
  /** When a statement was last emailed to the customer; null when never. */
  lastStatementAt: Date | null;
  /** The new-invoice form with this customer filled in; absent when the customer cannot be invoiced. */
  newInvoiceHref?: string;
}

function Summary({ invoices, currency, lastStatementAt }: Readonly<Omit<CustomerInvoicesProps, "newInvoiceHref">>) {
  const totals = totalsOf(invoices);
  const open = openInvoicesOf(invoices);
  const overdue = open.filter((invoice) => invoice.status === "overdue").length;
  return (
    <dl className="ib-totals ib-totals--strip">
      <div>
        <dt>Outstanding</dt>
        <dd>{formatMoney(totals.outstanding, currency)}</dd>
      </div>
      <div className={overdue > 0 ? "ib-total--critical" : undefined}>
        <dt>Overdue{overdue > 0 ? ` (${overdue})` : ""}</dt>
        <dd>{formatMoney(totals.overdue, currency)}</dd>
      </div>
      <div>
        <dt>Open invoices</dt>
        <dd>{open.length}</dd>
      </div>
      <div>
        <dt>Last statement</dt>
        <dd>{lastStatementAt ? formatDay(lastStatementAt) : "Never"}</dd>
      </div>
    </dl>
  );
}

function StatusBadge({ status, daysOverdue }: Readonly<Pick<InvoiceRow, "status" | "daysOverdue">>) {
  const { tone, label } = STATUS_BADGES[status];
  return (
    <span className={`ib-badge ib-badge--${tone}`}>
      {daysOverdue ? `${daysOverdue} ${daysOverdue === 1 ? "day" : "days"} overdue` : label}
    </span>
  );
}

const dayOrDash = (date?: Date) => (date ? formatDay(date) : "–");

function InvoiceTable({ invoices, currency }: Readonly<Pick<CustomerInvoicesProps, "invoices" | "currency">>) {
  return (
    <div className="ib-list-table">
      <div className="ib-list-table__body">
        <table className="ib-table">
          <caption className="ib-visually-hidden">Invoices, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Created</th>
              <th scope="col">Issue date</th>
              <th scope="col">Due date</th>
              <th scope="col">Status</th>
              <th scope="col" className="ib-num">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="ib-row-link">
                <th scope="row">
                  <a href={`/invoices/${invoice.id}/edit`}>{formatDay(invoice.createdAt)}</a>
                </th>
                <td data-label="Issue date">{dayOrDash(invoice.issuedAt)}</td>
                <td data-label="Due date">{dayOrDash(invoice.dueDate)}</td>
                <td data-label="Status">
                  <StatusBadge status={invoice.status} daysOverdue={invoice.daysOverdue} />
                </td>
                <td data-label="Amount" className="ib-num">
                  {formatMoney(invoice.amount, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Presentational: what the customer owes, then their invoices (newest first as given). A row opens its invoice. */
export function CustomerInvoices({ newInvoiceHref, ...props }: Readonly<CustomerInvoicesProps>) {
  const empty = props.invoices.length === 0;
  return (
    <section aria-labelledby="customer-invoices">
      <div className="ib-section-head">
        <h2 id="customer-invoices">Invoices</h2>
        {newInvoiceHref && !empty ? (
          <GlassButton href={newInvoiceHref} variant="accent">
            New invoice
          </GlassButton>
        ) : null}
      </div>
      <Summary {...props} />
      {empty ? (
        <div className="ib-empty">
          <p>No invoices yet. Invoices you create for this customer show up here with their due date and status.</p>
          {newInvoiceHref ? (
            <GlassButton href={newInvoiceHref} variant="accent">
              Create invoice
            </GlassButton>
          ) : null}
        </div>
      ) : (
        <InvoiceTable invoices={props.invoices} currency={props.currency} />
      )}
    </section>
  );
}
