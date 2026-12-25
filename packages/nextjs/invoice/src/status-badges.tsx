import { isDueFlag, PAYMENT_BADGES, STATUS_BADGES, type ReadStatus } from "./status";
import { BADGE_MESSAGES } from "./messages/badges";
import { STATUS_MESSAGES } from "./messages/status";
import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { ENGLISH } from "./error-text";

/**
 * The payment status, or Draft, then the due-date flag of an open invoice. A customer's row words
 * an overdue flag as the number of days.
 */
export function StatusBadges({ status, paymentStatus, daysOverdue, locale = ENGLISH }: Readonly<ReadStatus & { daysOverdue?: number; locale?: Locale }>) {
  const label = translator(STATUS_MESSAGES, locale);
  const t = translator(BADGE_MESSAGES, locale);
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
