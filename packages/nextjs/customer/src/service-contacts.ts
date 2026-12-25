import { ObjectId } from "mongodb";
import { contactSetErrors, validateContact, type Contact, type ContactErrors } from "./contacts";
import { englishMessage } from "./localize";
import { CONTACT_ERRORS } from "./messages/contact-errors";
import type { ContactResult, CustomerService } from "./service-types";
import type { CustomerDoc, CustomerStore } from "./store";

const CONFLICT: ContactErrors = { form: englishMessage(CONTACT_ERRORS, "conflict") };

/** Applies the cross-contact rules, then saves only if no one else changed the customer meanwhile. */
async function replaceContacts(
  store: CustomerStore,
  ownerId: string,
  id: string,
  doc: CustomerDoc,
  contacts: Contact[],
  changedId: string,
  at: Date,
): Promise<ContactResult> {
  const errors = contactSetErrors(contacts, changedId);
  if (errors) {
    return { ok: false, errors };
  }
  return (await store.setContactsOwned(id, ownerId, contacts, doc.updatedAt, at))
    ? { ok: true }
    : { ok: false, errors: CONFLICT };
}

/** The customer service methods that read and change a customer's contacts. */
export function createContactMethods(
  store: CustomerStore,
  now: () => Date,
): Pick<CustomerService, "getContacts" | "saveContact" | "removeContact"> {
  return {
    async getContacts(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? { name: doc.name, billingEmail: doc.billingEmail, contacts: doc.contacts ?? [] } : null;
    },

    async saveContact(ownerId, id, contactId, raw) {
      const checked = validateContact(raw);
      if (!checked.ok) {
        return checked;
      }
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.contacts ?? [];
      if (!doc || (contactId !== null && !current.some((contact) => contact.id === contactId))) {
        return { ok: false, notFound: true };
      }
      const saved: Contact = { ...checked.value, id: contactId ?? new ObjectId().toHexString() };
      const contacts =
        contactId === null
          ? [...current, saved]
          : current.map((contact) => (contact.id === contactId ? saved : contact));
      return replaceContacts(store, ownerId, id, doc, contacts, saved.id, now());
    },

    async removeContact(ownerId, id, contactId) {
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.contacts ?? [];
      if (!doc || !current.some((contact) => contact.id === contactId)) {
        return { ok: false, notFound: true };
      }
      const contacts = current.filter((contact) => contact.id !== contactId);
      return replaceContacts(store, ownerId, id, doc, contacts, contactId, now());
    },
  };
}
