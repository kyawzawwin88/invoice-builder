"use client";

import {
  RECIPIENT_KINDS,
  RECIPIENT_LABELS,
  recipientFieldName,
  type Contact,
} from "@invoice-builder/nextjs-customer/views";
import { useActionState } from "react";
import type { SendInvoiceEmailState } from "./actions";
import { GlassButton, GlassSelect, useConfirm } from "@invoice-builder/nextjs-app-shell";

interface SendInvoiceEmailProps {
  action: (state: SendInvoiceEmailState, formData: FormData) => Promise<SendInvoiceEmailState>;
  contacts: readonly Contact[];
  billingEmail: string;
  invoiceNumber: string;
  /** The name the PDF is attached under. */
  attachment: string;
}

/** Who the email goes to as the form stands now: each contact's chosen To or CC, or the billing email without contacts. */
function recipientsOf(form: HTMLFormElement, contacts: readonly Contact[], billingEmail: string) {
  if (contacts.length === 0) {
    return { to: billingEmail, cc: "no one" };
  }
  const chosen = new FormData(form);
  const emails = (kind: string) =>
    contacts
      .filter((contact) => chosen.get(recipientFieldName(contact.id)) === kind)
      .map((contact) => contact.email)
      .join(", ") || "no one";
  return { to: emails("to"), cc: emails("cc") };
}

type Review = Pick<SendInvoiceEmailProps, "invoiceNumber" | "attachment"> & { to: string; cc: string };

/** What the user confirms before anything is sent. */
function review({ to, cc, invoiceNumber, attachment }: Review) {
  return (
    <>
      To: {to}
      <br />
      CC: {cc}
      <br />
      Invoice: {invoiceNumber}
      <br />
      Attachment: {attachment}
    </>
  );
}

/** The issued invoice's send step: To/CC per contact, starting from each contact's saved default. */
export function SendInvoiceEmail({ action, contacts, billingEmail, invoiceNumber, attachment }: Readonly<SendInvoiceEmailProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const { confirm, dialog } = useConfirm();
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
        <GlassButton
          type="button"
          variant="accent"
          disabled={pending}
          onClick={(event) => {
            // The button sits inside this form, so there is always one to read.
            const form = event.currentTarget.closest("form") as HTMLFormElement;
            confirm(
              {
                title: "Send invoice email?",
                description: review({ ...recipientsOf(form, contacts, billingEmail), invoiceNumber, attachment }),
                confirmLabel: "Send email",
              },
              () => form.requestSubmit(),
            );
          }}
        >
          Send invoice email
        </GlassButton>
      </form>
      {dialog}
    </section>
  );
}
