import type { PaymentHistory } from "./detail";
import type { Payment } from "./payment-store";
import { formatDay } from "./status";
import { formatMoney } from "./totals";

function PaymentTable({ payments, currency }: Readonly<{ payments: readonly Payment[]; currency: string }>) {
  return (
    <div className="ib-list-table">
      <div className="ib-list-table__body">
        <table className="ib-table">
          <caption className="ib-visually-hidden">Payments</caption>
          <thead>
            <tr>
              <th scope="col">Reference</th>
              <th scope="col">Date</th>
              <th scope="col" className="ib-num">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment, index) => (
              <tr key={index}>
                <th scope="row">{payment.reference}</th>
                <td data-label="Date">{formatDay(payment.date)}</td>
                <td data-label="Amount" className="ib-num">
                  {formatMoney(payment.amount, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The read-only payments of an invoice with what has been paid and what remains. */
export function PaymentHistorySection({ history, currency }: Readonly<{ history: PaymentHistory; currency: string }>) {
  const { payments, totalPaid, remaining, markedPaid } = history;
  return (
    <section aria-labelledby="payments">
      <h2 id="payments">Payments</h2>
      {payments.length > 0 ? (
        <PaymentTable payments={payments} currency={currency} />
      ) : (
        <div className="ib-empty">
          <p>
            {markedPaid ? "This invoice was marked as paid without recorded payments." : "No payments are recorded."}
          </p>
        </div>
      )}
      <dl aria-label="Payment totals" className="ib-invoice-totals">
        <div className="ib-invoice-totals__row">
          <dt>Total paid</dt>
          <dd>{formatMoney(totalPaid, currency)}</dd>
        </div>
        <div className="ib-invoice-totals__row ib-invoice-totals__row--total">
          <dt>Remaining balance</dt>
          <dd>{formatMoney(remaining, currency)}</dd>
        </div>
      </dl>
    </section>
  );
}
