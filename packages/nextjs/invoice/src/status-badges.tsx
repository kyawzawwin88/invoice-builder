import { isDueFlag, PAYMENT_BADGES, STATUS_BADGES, type ReadStatus } from "./status";

/**
 * The payment status, or Draft, then the due-date flag of an open invoice. A customer's row words
 * an overdue flag as the number of days.
 */
export function StatusBadges({ status, paymentStatus, daysOverdue }: Readonly<ReadStatus & { daysOverdue?: number }>) {
  const main = paymentStatus ? PAYMENT_BADGES[paymentStatus] : STATUS_BADGES[status];
  const due = paymentStatus && isDueFlag(status) ? STATUS_BADGES[status] : undefined;
  const days = daysOverdue ? `${daysOverdue} ${daysOverdue === 1 ? "day" : "days"} overdue` : undefined;
  return (
    <>
      <span className={`ib-badge ib-badge--${main.tone}`}>{main.label}</span>
      {due ? (
        <>
          {" "}
          <span className={`ib-badge ib-badge--${due.tone}`}>{days ?? due.label}</span>
        </>
      ) : null}
    </>
  );
}
