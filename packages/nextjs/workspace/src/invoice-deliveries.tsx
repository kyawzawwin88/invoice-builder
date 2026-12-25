"use client";

import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";
import type { DeliveryView } from "@invoice-builder/nextjs-invoice";
import { useActionState } from "react";
import type { SendInvoiceEmailState } from "./actions";

type RetryAction = (state: SendInvoiceEmailState, formData: FormData) => Promise<SendInvoiceEmailState>;

const OUTCOMES: Readonly<Record<DeliveryView["status"], string>> = {
  sending: "Sending",
  sent: "Sent",
  failed: "Failed",
  unconfirmed: "Unconfirmed",
};

const timeOf = (date: Date) =>
  `${date.toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`;

const KINDS: Readonly<Record<DeliveryView["kind"], string>> = { invoice: "Invoice", reminder: "Payment reminder" };

function recipientsText({ to, cc }: DeliveryView) {
  return `${to.join(", ")}${cc.length > 0 ? `, CC ${cc.join(", ")}` : ""}`;
}

interface RowProps {
  delivery: DeliveryView;
  formAction: (formData: FormData) => void;
  pending: boolean;
}

function RetryForm({ delivery, formAction, pending }: Readonly<RowProps>) {
  return (
    <form action={formAction}>
      <input type="hidden" name="deliveryId" value={delivery.id} />
      <ConfirmSubmitButton
        disabled={pending}
        confirmation={{
          title: "Retry invoice email?",
          description: `To: ${recipientsText(delivery)}`,
          confirmLabel: "Retry email",
        }}
      >
        Retry
      </ConfirmSubmitButton>
    </form>
  );
}

function DeliveryRow(row: Readonly<RowProps>) {
  const { status, attempts, retry } = row.delivery;
  return (
    <tr>
      <th scope="row">{recipientsText(row.delivery)}</th>
      <td data-label="Email">{KINDS[row.delivery.kind]}</td>
      <td data-label="Attempts">
        <ul>
          {attempts.map(({ startedAt, outcome, message }) => (
            <li key={startedAt.getTime()}>
              {timeOf(startedAt)}: {OUTCOMES[outcome]}
              {message ? `. ${message}` : ""}
            </li>
          ))}
        </ul>
      </td>
      <td data-label="Outcome">
        <strong>{OUTCOMES[status]}</strong>
        {status === "unconfirmed" ? <p>The email may or may not have been sent.</p> : null}
        {retry === "offered" ? <RetryForm {...row} /> : null}
        {retry === "expired" ? <p>Check with the customer before sending again.</p> : null}
      </td>
    </tr>
  );
}

/** Every email of the invoice with its outcome, and Retry where sending again is safe. */
export function InvoiceDeliveries({ deliveries, retry }: Readonly<{ deliveries: readonly DeliveryView[]; retry: RetryAction }>) {
  const [state, formAction, pending] = useActionState(retry, undefined);
  if (deliveries.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="invoice-deliveries">
      <h2 id="invoice-deliveries">Email deliveries</h2>
      {state && "error" in state ? <p role="alert">{state.error}</p> : null}
      {state && "sent" in state ? <p role="status">Email sent.</p> : null}
      <div className="ib-list-table">
        <div className="ib-list-table__body">
          <table className="ib-table">
            <caption className="ib-visually-hidden">Email deliveries</caption>
            <thead>
              <tr>
                <th scope="col">Recipients</th>
                <th scope="col">Email</th>
                <th scope="col">Attempts</th>
                <th scope="col">Outcome</th>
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
