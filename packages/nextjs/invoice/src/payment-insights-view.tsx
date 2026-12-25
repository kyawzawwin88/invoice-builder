"use client";

import { MIN_PAID_INVOICES, type PaymentInsights } from "./payment-insights";
import { formatDay } from "./status";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { INSIGHT_MESSAGES } from "./messages/customer";

interface CustomerPaymentInsightsProps {
  insights: PaymentInsights;
}

function Figures({ insights }: Readonly<{ insights: Extract<PaymentInsights, { enough: true }> }>) {
  const t = useMessages(INSIGHT_MESSAGES);
  const { language } = useLocale();
  const figures = [
    [t("averageDays"), t("days", { count: Math.round(insights.averageDaysToPay) })],
    [t("onTime"), `${Math.round(insights.onTimeRate * 100)}%`],
    [t("late"), String(insights.lateCount)],
    [t("lastPayment"), formatDay(insights.lastPaidAt, language)],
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
  const t = useMessages(INSIGHT_MESSAGES);
  return (
    <>
      <p id="payment-insights-progress">
        <strong>{t("progress", { count: paidCount, needed: MIN_PAID_INVOICES })}</strong>
      </p>
      <progress className="ib-progress" aria-labelledby="payment-insights-progress" value={paidCount} max={MIN_PAID_INVOICES} />
      <p className="ib-action-card__note">{t("later")}</p>
    </>
  );
}

/** Presentational: how the customer pays, or how much history is still missing to say. */
export function CustomerPaymentInsights({ insights }: Readonly<CustomerPaymentInsightsProps>) {
  const t = useMessages(INSIGHT_MESSAGES);
  return (
    <section aria-labelledby="payment-insights" className="ib-card ib-panel">
      <div className="ib-panel__head">
        <h2 id="payment-insights">{t("title")}</h2>
        {insights.latePayer ? <span className="ib-badge ib-badge--critical">{t("latePayer")}</span> : null}
      </div>
      {insights.enough ? <Figures insights={insights} /> : <Progress paidCount={insights.paidCount} />}
    </section>
  );
}
