import { GlassButton } from "@invoice-builder/nextjs-app-shell";
import { formatDay, formatMoney, OPEN_STATUSES, openInvoicesOf, totalsOf, type InvoiceRow, type Money } from "./status";
import { StatusBadges } from "./status-badges";

interface CustomerInvoicesProps {
  invoices: readonly InvoiceRow[];
  /** The customer's default currency, listed first and used to show 0 when nothing is owed. */
  currency: string;
  /** When a statement was last emailed to the customer; null when never. */
  lastStatementAt: Date | null;
  /** The new-invoice form with this customer filled in; absent when the customer cannot be invoiced. */
  newInvoiceHref?: string;
}

/** One value per currency; currencies are never added together. */
function Amounts({ totals }: Readonly<{ totals: readonly Money[] }>) {
  return totals.map(({ currency, amount }) => <dd key={currency}>{formatMoney(amount, currency)}</dd>);
}

function Summary({ invoices, currency, lastStatementAt }: Readonly<Omit<CustomerInvoicesProps, "newInvoiceHref">>) {
  const totals = totalsOf(invoices, currency);
  const open = openInvoicesOf(invoices);
  const overdue = open.filter((invoice) => invoice.status === "overdue").length;
  return (
    <dl className="ib-totals ib-totals--strip">
      <div>
        <dt>Outstanding</dt>
        <Amounts totals={totals.outstanding} />
      </div>
      <div className={overdue > 0 ? "ib-total--critical" : undefined}>
        <dt>Overdue{overdue > 0 ? ` (${overdue})` : ""}</dt>
        <Amounts totals={totals.overdue} />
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

const dayOrDash = (date?: Date) => (date ? formatDay(date) : "–");

const openBalanceOrDash = ({ status, balance, currency }: InvoiceRow) =>
  OPEN_STATUSES.includes(status) ? formatMoney(balance, currency) : "–";

function InvoiceTable({ invoices }: Readonly<Pick<CustomerInvoicesProps, "invoices">>) {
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
                Total
              </th>
              <th scope="col" className="ib-num">
                Balance
              </th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="ib-row-link">
                <th scope="row">
                  <a href={`/invoices/${invoice.id}`}>{formatDay(invoice.createdAt)}</a>
                </th>
                <td data-label="Issue date">{dayOrDash(invoice.issuedAt)}</td>
                <td data-label="Due date">{dayOrDash(invoice.dueDate)}</td>
                <td data-label="Status">
                  <StatusBadges
                    status={invoice.status}
                    paymentStatus={invoice.paymentStatus}
                    daysOverdue={invoice.daysOverdue}
                  />
                </td>
                <td data-label="Total" className="ib-num">
                  {formatMoney(invoice.total, invoice.currency)}
                </td>
                <td data-label="Balance" className="ib-num">
                  {openBalanceOrDash(invoice)}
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
        <InvoiceTable invoices={props.invoices} />
      )}
    </section>
  );
}
