import { formatMoney, type InvoiceTotals } from "./totals";

/** Subtotal, tax and total of an invoice, in its currency. */
export function TotalsSummary({ totals, currency }: Readonly<{ totals: InvoiceTotals; currency: string }>) {
  return (
    <dl aria-label="Invoice totals">
      <dt>Subtotal</dt>
      <dd>{formatMoney(totals.subtotal, currency)}</dd>
      <dt>Tax</dt>
      <dd>{formatMoney(totals.tax, currency)}</dd>
      <dt>Total</dt>
      <dd>{formatMoney(totals.total, currency)}</dd>
    </dl>
  );
}
