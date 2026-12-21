import { ContactForm } from "./contact-form";
import type { ContactFormState } from "./actions";
import { emptyContactValues, RECIPIENT_LABELS, type Contact } from "./contacts";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

interface ContactsSectionProps {
  contacts: readonly Contact[];
  saveAction: (state: ContactFormState, formData: FormData) => Promise<ContactFormState>;
  removeAction: (contactId: string) => Promise<void>;
  /** Set when a removal was refused because it would leave contacts without a To recipient. */
  removeRefused?: boolean;
}

/** Presentational: the customer's contacts with edit and remove controls, and a form to add one. */
export function ContactsSection({
  contacts,
  saveAction,
  removeAction,
  removeRefused,
}: Readonly<ContactsSectionProps>) {
  return (
    <section aria-labelledby="customer-contacts">
      <h2 id="customer-contacts">Contacts</h2>
      {removeRefused ? (
        <p role="alert">
          Keep at least one contact as To before removing this one, or remove the other contacts first.
        </p>
      ) : null}
      {contacts.length === 0 ? (
        <p>No contacts yet. Invoice emails go to the billing email.</p>
      ) : (
        <ul>
          {contacts.map((contact) => (
            <li key={contact.id}>
              <p>
                <strong>{contact.name}</strong>, {contact.role} · {contact.email} ·{" "}
                {RECIPIENT_LABELS[contact.recipient]}
              </p>
              <details>
                <summary>Edit {contact.name}</summary>
                <ContactForm
                  action={saveAction}
                  contactId={contact.id}
                  idPrefix={`contact-${contact.id}`}
                  initial={contact}
                  submitLabel="Save contact"
                />
              </details>
              <form action={removeAction.bind(null, contact.id)}>
                <GlassButton type="submit" variant="danger" aria-label={`Remove ${contact.name}`}>
                  Remove
                </GlassButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <h3>Add contact</h3>
      <ContactForm
        action={saveAction}
        idPrefix="new-contact"
        initial={emptyContactValues(contacts.length === 0 ? "to" : "none")}
        submitLabel="Add contact"
      />
    </section>
  );
}
