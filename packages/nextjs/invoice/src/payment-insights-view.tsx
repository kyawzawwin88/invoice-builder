import type { PaymentInsights } from "./payment-insights";

interface CustomerPaymentInsightsProps {
  insights: PaymentInsights;
}

/** Presentational: how the customer pays, or that there is not enough history to say. */
export function CustomerPaymentInsights({ insights }: Readonly<CustomerPaymentInsightsProps>) {
  return (
    <section aria-labelledby="payment-insights">
      <h2 id="payment-insights">Payment behaviour</h2>
      {insights.latePayer ? <span className="ib-badge ib-badge--critical">Late payer</span> : null}
      {insights.enough ? (
        <dl className="ib-totals">
          <div>
            <dt>Average days to pay</dt>
            <dd>{Math.round(insights.averageDaysToPay)} days</dd>
          </div>
          <div>
            <dt>On-time rate</dt>
            <dd>{Math.round(insights.onTimeRate * 100)}%</dd>
          </div>
        </dl>
      ) : (
        <p>Not enough data: at least 3 paid invoices are needed to show payment behaviour.</p>
      )}
    </section>
  );
}
