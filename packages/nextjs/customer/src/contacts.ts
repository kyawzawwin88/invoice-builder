import { CONTACT_ERRORS } from "./messages/contact-errors";
import { CONTACT_FIELDS, RECIPIENT_MESSAGES } from "./messages/contacts";
import { englishText, type Problem } from "./problem";
import { isEmail } from "./validation";

/** How a contact receives invoice emails by default: To, CC, or not at all. */
export const RECIPIENT_KINDS = ["to", "cc", "none"] as const;
export type RecipientKind = (typeof RECIPIENT_KINDS)[number];

export const RECIPIENT_LABELS: Record<RecipientKind, string> = RECIPIENT_MESSAGES.en;

export interface Contact {
  id: string;
  name: string;
  email: string;
  /** Free text such as "Accounts payable". */
  role: string;
  recipient: RecipientKind;
}

export const CONTACT_FIELD_NAMES = ["name", "email", "role", "recipient"] as const;
export type ContactFieldName = (typeof CONTACT_FIELD_NAMES)[number];
export type ContactValues = Record<ContactFieldName, string>;
/** `form` carries a rule that spans contacts rather than one field. */
export type ContactProblem = Problem<(typeof CONTACT_ERRORS)["en"]>;
export type ContactErrors = Partial<Record<ContactFieldName | "form", ContactProblem>>;
/** The errors as the form shows them, in the reader's language. */
export type ContactMessages = Partial<Record<ContactFieldName | "form", string>>;

export const CONTACT_LABELS: Record<ContactFieldName, string> = CONTACT_FIELDS.en;

const MAX_LENGTH: Record<"name" | "email" | "role", number> = { name: 200, email: 254, role: 100 };

export function emptyContactValues(recipient: RecipientKind = "none"): ContactValues {
  return { name: "", email: "", role: "", recipient };
}

export function readContactFields(formData: FormData): ContactValues {
  const values = emptyContactValues();
  for (const name of CONTACT_FIELD_NAMES) {
    const value = formData.get(name);
    values[name] = typeof value === "string" ? value : "";
  }
  return values;
}

export type ContactValidation =
  | { ok: true; value: Omit<Contact, "id"> }
  | { ok: false; errors: ContactErrors };

/** Trims the values and applies the same email rule as the customer's billing email. */
export function validateContact(raw: ContactValues): ContactValidation {
  const v = {} as ContactValues;
  for (const name of CONTACT_FIELD_NAMES) {
    v[name] = raw[name].trim();
  }
  const errors: ContactErrors = {};
  for (const name of ["name", "email", "role"] as const) {
    if (!v[name]) {
      errors[name] = { key: `${name}Required` };
    } else if (v[name].length > MAX_LENGTH[name]) {
      errors[name] = { key: `${name}TooLong`, values: { max: MAX_LENGTH[name] } };
    }
  }
  if (!errors.email && !isEmail(v.email)) {
    errors.email = { key: "invalidEmail" };
  }
  if (!(RECIPIENT_KINDS as readonly string[]).includes(v.recipient)) {
    errors.recipient = { key: "invalidRecipient" };
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: { name: v.name, email: v.email, role: v.role, recipient: v.recipient as RecipientKind },
  };
}

const NEEDS_TO: ContactProblem = { key: "needsTo" };

/** The cross-contact rules: no repeated email (any case), and a To contact whenever contacts exist. */
export function contactSetErrors(contacts: readonly Contact[], changedId: string): ContactErrors | null {
  const changed = contacts.find((contact) => contact.id === changedId);
  const key = changed?.email.toLowerCase();
  if (contacts.some((contact) => contact.id !== changedId && contact.email.toLowerCase() === key)) {
    return { email: { key: "duplicateEmail" } };
  }
  if (contacts.length > 0 && !contacts.some((contact) => contact.recipient === "to")) {
    return { form: NEEDS_TO };
  }
  return null;
}

export interface Recipients {
  to: string[];
  cc: string[];
}

export type RecipientResult =
  | { ok: true; recipients: Recipients }
  /** `error` is the English of `problem`; a page translates `problem`. */
  | { ok: false; error: string; problem: ContactProblem };

const refused = (problem: ContactProblem): RecipientResult => ({
  ok: false,
  error: englishText(CONTACT_ERRORS, problem),
  problem,
});

export const recipientFieldName = (contactId: string) => `recipient-${contactId}`;

/**
 * Who an invoice email goes to. Each contact's saved To/CC choice applies unless `chosen`
 * overrides it for this send. A customer without contacts falls back to its billing email.
 * At least one To is required, and an address is never listed twice.
 */
export function resolveRecipients(
  billingEmail: string,
  contacts: readonly Contact[],
  chosen: ReadonlyMap<string, string>,
): RecipientResult {
  if (contacts.length === 0) {
    return { ok: true, recipients: { to: [billingEmail], cc: [] } };
  }
  const recipients: Recipients = { to: [], cc: [] };
  for (const contact of contacts) {
    const kind = chosen.get(contact.id) ?? contact.recipient;
    if (kind === "to" || kind === "cc") {
      recipients[kind].push(contact.email);
    } else if (kind !== "none") {
      return refused({ key: "invalidRecipientFor", values: { name: contact.name } });
    }
  }
  if (recipients.to.length === 0) {
    return refused(NEEDS_TO);
  }
  return { ok: true, recipients };
}
