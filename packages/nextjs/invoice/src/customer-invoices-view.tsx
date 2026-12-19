import {
  formatDay,
  formatMoney,
  STATUS_BADGES,
  totalsOf,
  type InvoiceRow,
} from "./status";

interface CustomerInvoicesProps {
  invoices: readonly InvoiceRow[];
  /** The customer's default currency, which the totals are shown in. */
  currency: string;
}

/** Presentational: the customer's invoices (newest first as given) with outstanding and overdue totals. */
export function CustomerInvoices({ invoices, currency }: Readonly<CustomerInvoicesProps>) {
  const totals = totalsOf(invoices);
  return (
    <section aria-labelledby="customer-invoices">
      <h2 id="customer-invoices">Invoices</h2>
      <dl className="ib-totals">
        <div>
          <dt>Total outstanding</dt>
          <dd>{formatMoney(totals.outstanding, currency)}</dd>
        </div>
        <div>
          <dt>Total overdue</dt>
          <dd>{formatMoney(totals.overdue, currency)}</dd>
        </div>
      </dl>
      {invoices.length === 0 ? (
        <p>No invoices yet</p>
      ) : (
        <table className="ib-table">
          <caption className="ib-visually-hidden">Invoices, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Created</th>
              <th scope="col">Status</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => {
              const badge = STATUS_BADGES[invoice.status];
              return (
                <tr key={invoice.id}>
                  <th scope="row" data-label="Created">
                    <a href={`/invoices/${invoice.id}/edit`}>{formatDay(invoice.createdAt)}</a>
                  </th>
                  <td data-label="Status">
                    <span className={`ib-badge ib-badge--${badge.tone}`}>{badge.label}</span>
                  </td>
                  <td data-label="Amount">{formatMoney(invoice.amount, currency)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
