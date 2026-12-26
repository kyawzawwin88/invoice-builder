"use client";

import {
  RECIPIENT_KINDS,
  RECIPIENT_MESSAGES,
  recipientFieldName,
  type Contact,
} from "@invoice-builder/nextjs-customer/views";
import type { Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useActionState } from "react";
import type { SendInvoiceEmailState } from "./actions";
import { SEND_EMAIL_MESSAGES } from "./messages/send-email";
import { GlassButton, GlassSelect, useConfirm } from "@invoice-builder/nextjs-app-shell";

interface SendInvoiceEmailProps {
  action: (state: SendInvoiceEmailState, formData: FormData) => Promise<SendInvoiceEmailState>;
  contacts: readonly Contact[];
  billingEmail: string;
  invoiceNumber: string;
  /** The name the PDF is attached under. */
  attachment: string;
  /** Sent with the form, so one submitted twice makes one delivery. */
  deliveryKey: string;
  /** An earlier email of this invoice may have arrived. */
  unconfirmed?: boolean;
}

/** Who the email goes to as the form stands now: each contact's chosen To or CC, or the billing email without contacts. */
function recipientsOf(form: HTMLFormElement, contacts: readonly Contact[], billingEmail: string, noOne: string) {
  if (contacts.length === 0) {
    return { to: billingEmail, cc: noOne };
  }
  const chosen = new FormData(form);
  const emails = (kind: string) =>
    contacts
      .filter((contact) => chosen.get(recipientFieldName(contact.id)) === kind)
      .map((contact) => contact.email)
      .join(", ") || noOne;
  return { to: emails("to"), cc: emails("cc") };
}

type Review = Pick<SendInvoiceEmailProps, "invoiceNumber" | "attachment" | "unconfirmed"> & { to: string; cc: string };

type EmailText = Translate<typeof SEND_EMAIL_MESSAGES.en>;

/** What the user confirms before anything is sent. */
function review({ to, cc, invoiceNumber, attachment, unconfirmed }: Review, t: EmailText) {
  return (
    <>
      {t("toLine", { emails: to })}
      <br />
      {t("ccLine", { emails: cc })}
      <br />
      {t("invoiceLine", { number: invoiceNumber })}
      <br />
      {t("attachmentLine", { name: attachment })}
      {unconfirmed ? (
        <>
          <br />
          {t("mayArrive")}
        </>
      ) : null}
    </>
  );
}

function SendResult({ state, t }: Readonly<{ state: SendInvoiceEmailState; t: EmailText }>) {
  if (!state) {
    return null;
  }
  if ("error" in state) {
    return <p role="alert">{state.error}</p>;
  }
  const { to, cc } = state.sent;
  return (
    <output>
      {t("sentTo", { emails: to.join(", ") })}
      {cc.length > 0 ? t("sentCc", { emails: cc.join(", ") }) : ""}
    </output>
  );
}

/** The issued invoice's send step: To/CC per contact, starting from each contact's saved default. */
export function SendInvoiceEmail(props: Readonly<SendInvoiceEmailProps>) {
  const { action, contacts, billingEmail, invoiceNumber, attachment, deliveryKey, unconfirmed } = props;
  const [state, formAction, pending] = useActionState(action, undefined);
  const { confirm, dialog } = useConfirm();
  const t = useMessages(SEND_EMAIL_MESSAGES);
  const recipientText = useMessages(RECIPIENT_MESSAGES);

  function confirmSend(form: HTMLFormElement) {
    const recipients = recipientsOf(form, contacts, billingEmail, t("noOne"));
    const description = review({ ...recipients, invoiceNumber, attachment, unconfirmed }, t);
    confirm({ title: t("confirmTitle"), description, confirmLabel: t("confirm") }, () => form.requestSubmit());
  }

  return (
    <section aria-labelledby="send-invoice-email">
      <h2 id="send-invoice-email">{t("heading")}</h2>
      <form action={formAction}>
        <input type="hidden" name="deliveryKey" value={deliveryKey} />
        {contacts.length === 0 ? (
          <p>{t("noContacts", { email: billingEmail })}</p>
        ) : (
          contacts.map((contact) => (
            <GlassSelect
              key={contact.id}
              label={`${contact.name}, ${contact.role} (${contact.email})`}
              options={RECIPIENT_KINDS.map((kind) => ({ value: kind, label: recipientText(kind) }))}
              id={recipientFieldName(contact.id)}
              name={recipientFieldName(contact.id)}
              defaultValue={contact.recipient}
            />
          ))
        )}
        <SendResult state={state} t={t} />
        <GlassButton
          type="button"
          variant="accent"
          disabled={pending}
          // The button sits inside this form, so there is always one to read.
          onClick={(event) => confirmSend(event.currentTarget.closest("form") as HTMLFormElement)}
        >
          {t("send")}
        </GlassButton>
      </form>
      {dialog}
    </section>
  );
}
