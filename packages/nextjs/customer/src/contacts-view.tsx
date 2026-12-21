"use client";

import { ListDetail } from "@invoice-builder/nextjs-app-shell";
import { useRouter } from "next/navigation";
import type { ContactFormState } from "./actions";
import { ContactForm } from "./contact-form";
import { emptyContactValues, RECIPIENT_LABELS, type Contact, type ContactValues } from "./contacts";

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
  const valuesOf = (contact?: Contact): ContactValues =>
    contact
      ? { name: contact.name, email: contact.email, role: contact.role, recipient: contact.recipient }
      : emptyContactValues(contacts.length === 0 ? "to" : "none");

  async function restore(contact: Contact) {
    const formData = new FormData();
    Object.entries(valuesOf(contact)).forEach(([name, value]) => formData.set(name, value));
    const result = await saveAction(undefined, formData);
    router.refresh();
    return result?.errors && Object.values(result.errors).join(" ");
  }

  return (
    <section aria-labelledby="customer-contacts">
      <h2 id="customer-contacts">Contacts</h2>
      {removeRefused ? (
        <p role="alert">
          Keep at least one contact as To before removing this one, or remove the other contacts first.
        </p>
      ) : null}
      <ListDetail
        tab="contacts"
        param="contact"
        label="Contacts"
        items={contacts}
        empty="No contacts yet. Invoice emails go to the billing email."
        newLabel="New contact"
        renderItem={(contact) => (
          <>
            <strong>{contact.name}</strong>
            <span>
              {contact.role} · {contact.email} · {RECIPIENT_LABELS[contact.recipient]}
            </span>
          </>
        )}
        removeAction={removeAction}
        restore={restore}
        nameOf={(contact) => `Contact ${contact.name}`}
        titleOf={(contact) => (contact ? `Edit ${contact.name}` : "Add contact")}
        valuesOf={valuesOf}
      >
        {(contact) => (
          <ContactForm
            action={saveAction}
            contactId={contact?.id}
            idPrefix={contact ? `contact-${contact.id}` : "new-contact"}
            initial={valuesOf(contact)}
            submitLabel={contact ? "Save contact" : "Add contact"}
            onSaved={router.refresh}
          />
        )}
      </ListDetail>
    </section>
  );
}
