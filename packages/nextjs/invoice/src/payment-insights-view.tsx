import { MIN_PAID_INVOICES, type PaymentInsights } from "./payment-insights";
import { formatDay } from "./status";

interface CustomerPaymentInsightsProps {
  insights: PaymentInsights;
}

function Figures({ insights }: Readonly<{ insights: Extract<PaymentInsights, { enough: true }> }>) {
  const figures = [
    ["Average days to pay", `${Math.round(insights.averageDaysToPay)} days`],
    ["On-time rate", `${Math.round(insights.onTimeRate * 100)}%`],
    ["Paid late", String(insights.lateCount)],
    ["Last payment", formatDay(insights.lastPaidAt)],
  ];
  return (
    <dl className="ib-totals ib-totals--strip">
      {figures.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Progress({ paidCount }: Readonly<{ paidCount: number }>) {
  return (
    <>
      <p id="payment-insights-progress">
        <strong>
          {paidCount} of {MIN_PAID_INVOICES} paid invoices needed
        </strong>
      </p>
      <progress className="ib-progress" aria-labelledby="payment-insights-progress" value={paidCount} max={MIN_PAID_INVOICES} />
      <p className="ib-action-card__note">Then you see here how fast this customer pays, and how often on time.</p>
    </>
  );
}

/** Presentational: how the customer pays, or how much history is still missing to say. */
export function CustomerPaymentInsights({ insights }: Readonly<CustomerPaymentInsightsProps>) {
  return (
    <section aria-labelledby="payment-insights" className="ib-card ib-panel">
      <div className="ib-panel__head">
        <h2 id="payment-insights">Payment behaviour</h2>
        {insights.latePayer ? <span className="ib-badge ib-badge--critical">Late payer</span> : null}
      </div>
      {insights.enough ? <Figures insights={insights} /> : <Progress paidCount={insights.paidCount} />}
    </section>
  );
}
