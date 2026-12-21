"use client";

import {
  RECIPIENT_KINDS,
  RECIPIENT_LABELS,
  recipientFieldName,
  type Contact,
} from "@invoice-builder/nextjs-customer/views";
import { useActionState } from "react";
import type { SendInvoiceEmailState } from "./actions";
import { GlassButton, GlassSelect } from "@invoice-builder/nextjs-app-shell";

interface SendInvoiceEmailProps {
  action: (state: SendInvoiceEmailState, formData: FormData) => Promise<SendInvoiceEmailState>;
  contacts: readonly Contact[];
  billingEmail: string;
}

/** The invoice page's send step: To/CC per contact, starting from each contact's saved default. */
export function SendInvoiceEmail({ action, contacts, billingEmail }: Readonly<SendInvoiceEmailProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <section aria-labelledby="send-invoice-email">
      <h2 id="send-invoice-email">Email invoice</h2>
      <form action={formAction}>
        {contacts.length === 0 ? (
          <p>This customer has no contacts, so the email goes to {billingEmail}.</p>
        ) : (
          contacts.map((contact) => (
            <GlassSelect
              key={contact.id}
              label={`${contact.name}, ${contact.role} (${contact.email})`}
              options={RECIPIENT_KINDS.map((kind) => ({ value: kind, label: RECIPIENT_LABELS[kind] }))}
              id={recipientFieldName(contact.id)}
              name={recipientFieldName(contact.id)}
              defaultValue={contact.recipient}
            />
          ))
        )}
        {state && "error" in state ? <p role="alert">{state.error}</p> : null}
        {state && "sent" in state ? (
          <output>
            Sent to {state.sent.to.join(", ")}
            {state.sent.cc.length > 0 ? `, CC ${state.sent.cc.join(", ")}` : ""}
          </output>
        ) : null}
        <GlassButton type="submit" disabled={pending}>
          Send invoice email
        </GlassButton>
      </form>
    </section>
  );
}
