import { isDueFlag, PAYMENT_BADGES, STATUS_BADGES, type ReadStatus } from "./status";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { BADGE_MESSAGES } from "./messages/badges";
import { STATUS_MESSAGES } from "./messages/status";

/**
 * The payment status, or Draft, then the due-date flag of an open invoice. A customer's row words
 * an overdue flag as the number of days.
 */
export function StatusBadges({ status, paymentStatus, daysOverdue }: Readonly<ReadStatus & { daysOverdue?: number }>) {
  const label = useMessages(STATUS_MESSAGES);
  const t = useMessages(BADGE_MESSAGES);
  const main = paymentStatus ? PAYMENT_BADGES[paymentStatus] : STATUS_BADGES[status];
  const due = paymentStatus && isDueFlag(status) ? STATUS_BADGES[status] : undefined;
  const days = daysOverdue ? t(daysOverdue === 1 ? "dayOverdue" : "daysOverdue", { count: daysOverdue }) : undefined;
  return (
    <>
      <span className={`ib-badge ib-badge--${main.tone}`}>{label(paymentStatus ?? status)}</span>
      {due ? (
        <>
          {" "}
          <span className={`ib-badge ib-badge--${due.tone}`}>{days ?? label(status)}</span>
        </>
      ) : null}
    </>
  );
}
