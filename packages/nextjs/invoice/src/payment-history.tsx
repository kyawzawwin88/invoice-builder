"use client";

import { useActionState } from "react";
import type { PaymentHistory } from "./detail";
import type { PaymentEntry } from "./payment-store";
import { ReverseForm } from "./reverse-payment-form";
import type { ReversalState } from "./reversal-action";
import { isReversible, paymentKeyOf } from "./reversal-rules";
import { formatDay } from "./status";
import { formatMoney } from "./totals";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { HISTORY_MESSAGES } from "./messages/payments";

export type ReversePaymentAction = (state: ReversalState, formData: FormData) => Promise<ReversalState>;

interface PaymentTableProps {
  payments: readonly PaymentEntry[];
  currency: string;
  state: ReversalState;
  formAction: (formData: FormData) => void;
  pending: boolean;
}

function PaymentRow({ entry, payments, currency, state, formAction, pending }: Readonly<PaymentTableProps & { entry: PaymentEntry }>) {
  const t = useMessages(HISTORY_MESSAGES);
  const { language } = useLocale();
  const reversal = "reason" in entry ? entry : undefined;
  const error = state && "error" in state && state.payment === paymentKeyOf(entry) ? state.error : undefined;
  return (
    <tr>
      <th scope="row">{reversal ? t("reversalOf", { reference: entry.reference }) : entry.reference}</th>
      <td data-label={t("date")}>{formatDay(reversal ? reversal.at : entry.date, language)}</td>
      <td data-label={t("amount")} className="ib-num">
        {formatMoney(entry.amount, currency)}
      </td>
      <td data-label={t("reversal")}>
        {reversal ? reversal.reason : null}
        {isReversible(payments, entry) ? (
          <ReverseForm entry={entry} formAction={formAction} pending={pending} error={error} />
        ) : null}
      </td>
    </tr>
  );
}

function PaymentTable(table: Readonly<PaymentTableProps>) {
  const t = useMessages(HISTORY_MESSAGES);
  return (
    <div className="ib-list-table">
      <div className="ib-list-table__body">
        <table className="ib-table">
          <caption className="ib-visually-hidden">{t("title")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("reference")}</th>
              <th scope="col">{t("date")}</th>
              <th scope="col" className="ib-num">
                {t("amount")}
              </th>
              <th scope="col">{t("reversal")}</th>
            </tr>
          </thead>
          <tbody>
            {table.payments.map((entry) => (
              // A payment and its reversal have opposite amounts, so each key is its own.
              <PaymentRow key={paymentKeyOf(entry)} entry={entry} {...table} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface PaymentHistoryProps {
  history: PaymentHistory;
  currency: string;
  reversePayment: ReversePaymentAction;
}

/**
 * The payments of an invoice and their reversals, with Reverse, and what has been paid and what
 * remains. The outcome of a reversal stays shown when the refreshed page changes.
 */
export function PaymentHistorySection({ history, currency, reversePayment }: Readonly<PaymentHistoryProps>) {
  const { payments, totalPaid, remaining, markedPaid } = history;
  const t = useMessages(HISTORY_MESSAGES);
  const [state, formAction, pending] = useActionState<ReversalState, FormData>(reversePayment, undefined);
  return (
    <section aria-labelledby="payments">
      <h2 id="payments">{t("title")}</h2>
      {state && "reversed" in state ? <p role="status">{t("reversed")}</p> : null}
      {state && "refused" in state ? <p role="alert">{t(state.refused)}</p> : null}
      {payments.length > 0 ? (
        <PaymentTable payments={payments} currency={currency} state={state} formAction={formAction} pending={pending} />
      ) : (
        <div className="ib-empty">
          <p>
            {markedPaid ? t("markedPaid") : t("none")}
          </p>
        </div>
      )}
      <dl aria-label={t("totals")} className="ib-invoice-totals">
        <div className="ib-invoice-totals__row">
          <dt>{t("totalPaid")}</dt>
          <dd>{formatMoney(totalPaid, currency)}</dd>
        </div>
        <div className="ib-invoice-totals__row ib-invoice-totals__row--total">
          <dt>{t("remaining")}</dt>
          <dd>{formatMoney(remaining, currency)}</dd>
        </div>
      </dl>
    </section>
  );
}
