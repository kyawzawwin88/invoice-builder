"use client";

import { ListDetail } from "@invoice-builder/nextjs-app-shell";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useRouter } from "next/navigation";
import type { ContactFormState } from "./actions";
import { ContactForm } from "./contact-form";
import { emptyContactValues, type Contact, type ContactValues } from "./contacts";
import { localizeMessage } from "./localize";
import { CONTACT_ERRORS } from "./messages/contact-errors";
import { CONTACTS_TEXT, RECIPIENT_MESSAGES } from "./messages/contacts";

interface ContactsSectionProps {
  contacts: readonly Contact[];
  saveAction: (state: ContactFormState, formData: FormData) => Promise<ContactFormState>;
  removeAction: (contactId: string) => Promise<void>;
  /** Set when a removal was refused because it would leave contacts without a To recipient. */
  removeRefused?: boolean;
}

/** The customer's contacts, beside one form that edits the selected contact or adds a new one. */
export function ContactsSection({
  contacts,
  saveAction,
  removeAction,
  removeRefused,
}: Readonly<ContactsSectionProps>) {
  const router = useRouter();
  const locale = useLocale();
  const t = useMessages(CONTACTS_TEXT);
  const recipient = useMessages(RECIPIENT_MESSAGES);
  const valuesOf = (contact?: Contact): ContactValues =>
    contact
      ? { name: contact.name, email: contact.email, role: contact.role, recipient: contact.recipient }
      : emptyContactValues(contacts.length === 0 ? "to" : "none");

  async function restore(contact: Contact) {
    const formData = new FormData();
    Object.entries(valuesOf(contact)).forEach(([name, value]) => formData.set(name, value));
    const result = await saveAction(undefined, formData);
    router.refresh();
    const errors = Object.values(result?.errors ?? {});
    return errors.map((error) => localizeMessage(CONTACT_ERRORS, error, locale)).join(" ") || undefined;
  }

  return (
    <section aria-labelledby="customer-contacts">
      <h2 id="customer-contacts">{t("title")}</h2>
      {removeRefused ? (
        <p role="alert">{t("removeRefused")}</p>
      ) : null}
      <ListDetail
        tab="contacts"
        param="contact"
        label={t("title")}
        items={contacts}
        empty={t("empty")}
        newLabel={t("newContact")}
        renderItem={(contact) => (
          <>
            <strong>{contact.name}</strong>
            <span>
              {contact.role} · {contact.email} · {recipient(contact.recipient)}
            </span>
          </>
        )}
        removeAction={removeAction}
        restore={restore}
        nameOf={(contact) => t("contactName", { name: contact.name })}
        titleOf={(contact) => (contact ? t("edit", { name: contact.name }) : t("add"))}
        valuesOf={valuesOf}
      >
        {(contact) => (
          <ContactForm
            action={saveAction}
            contactId={contact?.id}
            idPrefix={contact ? `contact-${contact.id}` : "new-contact"}
            initial={valuesOf(contact)}
            submitLabel={t(contact ? "save" : "add")}
            onSaved={router.refresh}
          />
        )}
      </ListDetail>
    </section>
  );
}
