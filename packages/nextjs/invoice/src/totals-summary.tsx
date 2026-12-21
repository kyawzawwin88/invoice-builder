import { formatMoney, type InvoiceTotals } from "./totals";

/** Subtotal, tax and total of an invoice, in its currency. */
export function TotalsSummary({ totals, currency }: Readonly<{ totals: InvoiceTotals; currency: string }>) {
  return (
    <dl aria-label="Invoice totals" className="ib-invoice-totals">
      <div className="ib-invoice-totals__row">
        <dt>Subtotal</dt>
        <dd>{formatMoney(totals.subtotal, currency)}</dd>
      </div>
      <div className="ib-invoice-totals__row">
        <dt>Tax</dt>
        <dd>{formatMoney(totals.tax, currency)}</dd>
      </div>
      <div className="ib-invoice-totals__row ib-invoice-totals__row--total">
        <dt>Total</dt>
        <dd>{formatMoney(totals.total, currency)}</dd>
      </div>
    </dl>
  );
}
