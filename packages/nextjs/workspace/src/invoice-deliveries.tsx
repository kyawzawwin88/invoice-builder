"use client";

import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";
import { formatDate, translateStored, type Language, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { DeliveryView } from "@invoice-builder/nextjs-invoice";
import { useActionState } from "react";
import type { SendInvoiceEmailState } from "./actions";
import { DELIVERY_MESSAGES } from "./messages/deliveries";
import { DELIVERY_FAILURES } from "./messages/delivery-failures";

type RetryAction = (state: SendInvoiceEmailState, formData: FormData) => Promise<SendInvoiceEmailState>;

type DeliveryText = Translate<typeof DELIVERY_MESSAGES.en>;

const timeOf = (date: Date, language: Language) =>
  `${formatDate(date, language, { dateStyle: "medium", timeStyle: "short" })} UTC`;

function recipientsText({ to, cc }: DeliveryView, t: DeliveryText) {
  return `${to.join(", ")}${cc.length > 0 ? t("cc", { emails: cc.join(", ") }) : ""}`;
}

interface RowProps {
  delivery: DeliveryView;
  formAction: (formData: FormData) => void;
  pending: boolean;
}

function RetryForm({ delivery, formAction, pending }: Readonly<RowProps>) {
  const t = useMessages(DELIVERY_MESSAGES);
  return (
    <form action={formAction}>
      <input type="hidden" name="deliveryId" value={delivery.id} />
      <ConfirmSubmitButton
        disabled={pending}
        confirmation={{
          title: t("retryTitle"),
          description: t("retryDescription", { recipients: recipientsText(delivery, t) }),
          confirmLabel: t("retryConfirm"),
        }}
      >
        {t("retry")}
      </ConfirmSubmitButton>
    </form>
  );
}

function DeliveryRow(row: Readonly<RowProps>) {
  const { status, attempts, retry, kind } = row.delivery;
  const t = useMessages(DELIVERY_MESSAGES);
  const { language } = useLocale();
  return (
    <tr>
      <th scope="row">{recipientsText(row.delivery, t)}</th>
      <td data-label={t("email")}>{t(kind)}</td>
      <td data-label={t("attempts")}>
        <ul>
          {attempts.map(({ startedAt, outcome, message }) => (
            <li key={startedAt.getTime()}>
              {timeOf(startedAt, language)}: {t(outcome)}
              {message ? `. ${translateStored(DELIVERY_FAILURES, language, message)}` : ""}
            </li>
          ))}
        </ul>
      </td>
      <td data-label={t("outcome")}>
        <strong>{t(status)}</strong>
        {status === "unconfirmed" ? <p>{t("unsure")}</p> : null}
        {retry === "offered" ? <RetryForm {...row} /> : null}
        {retry === "expired" ? <p>{t("check")}</p> : null}
      </td>
    </tr>
  );
}

/** Every email of the invoice with its outcome, and Retry where sending again is safe. */
export function InvoiceDeliveries({ deliveries, retry }: Readonly<{ deliveries: readonly DeliveryView[]; retry: RetryAction }>) {
  const [state, formAction, pending] = useActionState(retry, undefined);
  const t = useMessages(DELIVERY_MESSAGES);
  if (deliveries.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="invoice-deliveries">
      <h2 id="invoice-deliveries">{t("heading")}</h2>
      {state && "error" in state ? <p role="alert">{state.error}</p> : null}
      {state && "sent" in state ? <p role="status">{t("emailSent")}</p> : null}
      <div className="ib-list-table">
        <div className="ib-list-table__body">
          <table className="ib-table">
            <caption className="ib-visually-hidden">{t("heading")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("recipients")}</th>
                <th scope="col">{t("email")}</th>
                <th scope="col">{t("attempts")}</th>
                <th scope="col">{t("outcome")}</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((delivery) => (
                <DeliveryRow key={delivery.id} delivery={delivery} formAction={formAction} pending={pending} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
