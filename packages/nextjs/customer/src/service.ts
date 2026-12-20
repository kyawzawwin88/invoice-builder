import { ObjectId } from "mongodb";
import {
  contactSetErrors,
  validateContact,
  type Contact,
  type ContactErrors,
  type ContactValues,
} from "./contacts";
import { duplicateWarnings } from "./duplicates";
import { DEFAULT_PLAN, PLANS, type CustomerLimit, type Plans } from "./plan";
import { classify, overLimit } from "./import-classify";
import type { ImportRow } from "./import";
import { hasTag, sameTag, validateNote, validateTag, type Note } from "./notes-tags";
import type { CustomerSummary } from "./list";
import type { CustomerDoc, CustomerStore } from "./store";
import { validateCustomer, type CustomerDetails, type FieldErrors, type FieldValues } from "./validation";

/** What an invoice copies from a customer: its defaults, with the billing address as display text. */
export interface CustomerOption {
  id: string;
  name: string;
  currency: string;
  paymentTerms: string;
  /** The customer's other defaults as form text; "" when the customer has none. */
  taxRate: string;
  language: string;
  reminderSchedule: string;
  billingAddress: string;
  /** True only for an archived customer an existing invoice still points at. */
  archived?: boolean;
}

/** The customer's saved fields with its archive state, for the detail page. */
export interface CustomerDetail {
  values: FieldValues;
  archived: boolean;
}

/** `hasInvoices` is supplied by the route layer so the customer domain never reads invoices. */
export type RemoveResult = "deleted" | "notFound" | "hasInvoices";

/** Nothing was saved: a name or billing email matches another customer, and the user has not confirmed. */
export interface DuplicateResult {
  ok: false;
  warnings: FieldErrors;
}

/** Nothing was saved: the workspace already has as many active customers as its plan allows. */
export interface LimitReachedResult {
  ok: false;
  limitReached: CustomerLimit;
}

export type CreateResult =
  | { ok: true; id: string; customer: CustomerOption }
  | { ok: false; errors: FieldErrors }
  | DuplicateResult
  | LimitReachedResult;

export type UnarchiveResult = { ok: true } | { ok: false; notFound: true } | LimitReachedResult;
export type UpdateResult =
  | { ok: true }
  | { ok: false; errors: FieldErrors }
  | DuplicateResult
  | { ok: false; notFound: true };

/** A customer's contacts with its billing email, the fallback recipient when it has no contacts. */
export interface CustomerContacts {
  name: string;
  billingEmail: string;
  contacts: Contact[];
}

export type ContactResult =
  | { ok: true }
  | { ok: false; errors: ContactErrors }
  | { ok: false; notFound: true };

/** A customer's internal notes and tags; never part of anything an invoice or email reads. */
export interface CustomerNotesTags {
  notes: Note[];
  tags: string[];
}

/** `error` is shown beside the note or tag form. */
export type TextResult =
  | { ok: true }
  | { ok: false; error: string }
  | { ok: false; notFound: true };

const TEXT_CONFLICT = "The customer changed while you were editing. Try again.";

const CONFLICT: ContactErrors = { form: "The contacts changed while you were editing. Try again." };

export interface CustomerService {
  /**
   * Validation errors block; a duplicate name or email blocks too unless `confirmed` is true; so
   * does a full plan (`limitReached`), which `confirmed` cannot override.
   */
  create(ownerId: string, raw: FieldValues, confirmed?: boolean): Promise<CreateResult>;
  /** Active customers for a picker, plus `keepId` when that customer is archived. */
  list(ownerId: string, keepId?: string): Promise<CustomerOption[]>;
  /** Every customer, archived ones flagged; the list page decides what to show. */
  listSummaries(ownerId: string): Promise<CustomerSummary[]>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  getDetail(ownerId: string, id: string): Promise<CustomerDetail | null>;
  /** False when the owner has no such customer. */
  archive(ownerId: string, id: string): Promise<boolean>;
  /** Refused with `limitReached` when the workspace's plan has no room for another active customer. */
  unarchive(ownerId: string, id: string): Promise<UnarchiveResult>;
  remove(ownerId: string, id: string, hasInvoices: () => Promise<boolean>): Promise<RemoveResult>;
  update(
    ownerId: string,
    id: string,
    raw: FieldValues,
    confirmed?: boolean,
  ): Promise<UpdateResult>;
  /** The owner's customer contacts; null when the owner has no such customer. */
  getContacts(ownerId: string, id: string): Promise<CustomerContacts | null>;
  /** Adds a contact, or edits the one named by `contactId`; the other contacts are left as they are. */
  saveContact(
    ownerId: string,
    id: string,
    contactId: string | null,
    raw: ContactValues,
  ): Promise<ContactResult>;
  removeContact(ownerId: string, id: string, contactId: string): Promise<ContactResult>;
  /** The owner's notes and tags for a customer; null when the owner has no such customer. */
  getNotesAndTags(ownerId: string, id: string): Promise<CustomerNotesTags | null>;
  /** Adds a note, or edits the one named by `noteId`; the other notes are left as they are. */
  saveNote(ownerId: string, id: string, noteId: string | null, text: string): Promise<TextResult>;
  removeNote(ownerId: string, id: string, noteId: string): Promise<TextResult>;
  /** Adds a tag unless the customer already has it, ignoring case. */
  addTag(ownerId: string, id: string, tag: string): Promise<TextResult>;
  /** Removes the tag matching `tag` ignoring case. */
  removeTag(ownerId: string, id: string, tag: string): Promise<TextResult>;
  /** Checks CSV rows with the manual entry rules and saves nothing. */
  previewImport(ownerId: string, rows: readonly FieldValues[]): Promise<ImportRow[]>;
  /** Saves the valid, non-duplicate rows; every other row is reported and skipped. */
  importCustomers(
    ownerId: string,
    rows: readonly FieldValues[],
  ): Promise<{ created: number; rows: ImportRow[] }>;
}

function toValues(doc: CustomerDetails): FieldValues {
  const { billingAddress: a } = doc;
  return {
    name: doc.name,
    billingEmail: doc.billingEmail,
    line1: a.line1,
    line2: a.line2,
    city: a.city,
    region: a.region,
    postalCode: a.postalCode,
    country: a.country,
    taxId: doc.taxId,
    defaultCurrency: doc.defaultCurrency,
    defaultPaymentTerms: String(doc.defaultPaymentTerms),
    defaultTaxRate: doc.defaultTaxRate == null ? "" : String(doc.defaultTaxRate),
    defaultLanguage: doc.defaultLanguage ?? "",
    defaultReminderSchedule: doc.defaultReminderSchedule ?? "",
  };
}

function toOption(id: string, details: CustomerDetails): CustomerOption {
  const { line1, line2, city, region, postalCode, country } = details.billingAddress;
  return {
    id,
    name: details.name,
    currency: details.defaultCurrency,
    paymentTerms: String(details.defaultPaymentTerms),
    taxRate: details.defaultTaxRate == null ? "" : String(details.defaultTaxRate),
    language: details.defaultLanguage ?? "",
    reminderSchedule: details.defaultReminderSchedule ?? "",
    billingAddress: [line1, line2, [city, region, postalCode].filter(Boolean).join(" "), country]
      .filter(Boolean)
      .join("\n"),
  };
}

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

/** A workspace's plan and its active customer limit; Infinity when the plan is unlimited. */
interface Quota {
  plan: string;
  planLabel: string;
  limit: number;
}

/**
 * `plans` maps each plan id to its active customer limit; a workspace with no stored plan, or
 * an unknown one, uses `DEFAULT_PLAN`. Writes that add an active customer are checked against the
 * limit before and re-counted after, so overlapping requests cannot keep it exceeded.
 */
export function createCustomerService(
  store: CustomerStore,
  now: () => Date = () => new Date(),
  plans: Plans = PLANS,
): CustomerService {
  /** The owner's plan and its limit. */
  async function quotaFor(ownerId: string): Promise<Quota> {
    const stored = await store.findPlan(ownerId);
    const plan = stored !== undefined && stored in plans ? stored : DEFAULT_PLAN;
    const { label, activeCustomerLimit } = plans[plan];
    return { plan, planLabel: label, limit: activeCustomerLimit ?? Infinity };
  }

  /** Active customers the plan still allows (Infinity when unlimited), never below 0. */
  async function capacityOf(ownerId: string, quota: Quota): Promise<number> {
    return Math.max(0, quota.limit - (await store.countActive(ownerId)));
  }

  /** True when a write that raised the active count went past the limit, so the caller must undo it. */
  async function overshot(ownerId: string, quota: Quota): Promise<boolean> {
    return (await store.countActive(ownerId)) > quota.limit;
  }

  const refusal = (limitReached: Quota): LimitReachedResult => ({ ok: false, limitReached });

  return {
    async create(ownerId, raw, confirmed = false) {
      const checked = validateCustomer(raw);
      if (!checked.ok) {
        return checked;
      }
      const quota = await quotaFor(ownerId);
      if ((await capacityOf(ownerId, quota)) === 0) {
        return refusal(quota);
      }
      const warnings = confirmed
        ? {}
        : duplicateWarnings(await store.listOwned(ownerId), checked.value);
      if (Object.keys(warnings).length > 0) {
        return { ok: false, warnings };
      }
      const at = now();
      const id = await store.insert({ ...checked.value, ownerId, createdAt: at, updatedAt: at });
      if (await overshot(ownerId, quota)) {
        await store.deleteOwned(id, ownerId);
        return refusal(quota);
      }
      return { ok: true, id, customer: toOption(id, checked.value) };
    },

    async previewImport(ownerId, rows) {
      const capacity = await capacityOf(ownerId, await quotaFor(ownerId));
      return (await classify(store, ownerId, rows, now(), capacity)).items;
    },

    async importCustomers(ownerId, rows) {
      const quota = await quotaFor(ownerId);
      const { items, accepted } = await classify(store, ownerId, rows, now(), await capacityOf(ownerId, quota));
      if (accepted.length === 0) {
        return { created: 0, rows: items };
      }
      await store.insertMany(accepted);
      if (await overshot(ownerId, quota)) {
        await store.deleteManyOwned(accepted.map((doc) => doc._id), ownerId);
        return { created: 0, rows: items.map((item) => (item.status === "valid" ? overLimit(item) : item)) };
      }
      return { created: accepted.length, rows: items };
    },

    async list(ownerId, keepId) {
      const docs = await store.listOwned(ownerId);
      return docs
        .filter((doc) => !doc.archivedAt || doc._id.toHexString() === keepId?.toLowerCase())
        .map((doc) => ({
          ...toOption(doc._id.toHexString(), doc),
          ...(doc.archivedAt ? { archived: true } : {}),
        }));
    },

    async listSummaries(ownerId) {
      const docs = await store.listOwned(ownerId);
      return docs.map((doc) => ({
        id: doc._id.toHexString(),
        name: doc.name,
        billingEmail: doc.billingEmail,
        currency: doc.defaultCurrency,
        archived: Boolean(doc.archivedAt),
        tags: doc.tags ?? [],
        taxId: doc.taxId,
        address: toOption(doc._id.toHexString(), doc).billingAddress,
        createdAt: doc.createdAt,
      }));
    },

    async get(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return null;
      }
      return toValues(doc);
    },

    async getDetail(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? { values: toValues(doc), archived: Boolean(doc.archivedAt) } : null;
    },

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

    async getNotesAndTags(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? { notes: doc.notes ?? [], tags: doc.tags ?? [] } : null;
    },

    async saveNote(ownerId, id, noteId, text) {
      const checked = validateNote(text);
      if (!checked.ok) {
        return checked;
      }
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.notes ?? [];
      if (!doc || (noteId !== null && !current.some((note) => note.id === noteId))) {
        return { ok: false, notFound: true };
      }
      const at = now();
      const notes =
        noteId === null
          ? [...current, { id: new ObjectId().toHexString(), text: checked.value, createdAt: at, updatedAt: at }]
          : current.map((note) =>
              note.id === noteId ? { ...note, text: checked.value, updatedAt: at } : note,
            );
      return (await store.setNotesOwned(id, ownerId, notes, doc.updatedAt, at))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },

    async removeNote(ownerId, id, noteId) {
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.notes ?? [];
      if (!doc || !current.some((note) => note.id === noteId)) {
        return { ok: false, notFound: true };
      }
      const notes = current.filter((note) => note.id !== noteId);
      return (await store.setNotesOwned(id, ownerId, notes, doc.updatedAt, now()))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },

    async addTag(ownerId, id, raw) {
      const checked = validateTag(raw);
      if (!checked.ok) {
        return checked;
      }
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return { ok: false, notFound: true };
      }
      if (hasTag(doc.tags, checked.value)) {
        return { ok: false, error: "This customer already has that tag" };
      }
      const tags = [...(doc.tags ?? []), checked.value];
      return (await store.setTagsOwned(id, ownerId, tags, doc.updatedAt, now()))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },

    async removeTag(ownerId, id, tag) {
      const doc = await store.findOwned(id, ownerId);
      const current = doc?.tags ?? [];
      if (!doc || !hasTag(current, tag)) {
        return { ok: false, notFound: true };
      }
      const tags = current.filter((candidate) => !sameTag(candidate, tag));
      return (await store.setTagsOwned(id, ownerId, tags, doc.updatedAt, now()))
        ? { ok: true }
        : { ok: false, error: TEXT_CONFLICT };
    },

    async update(ownerId, id, raw, confirmed = false) {
      const checked = validateCustomer(raw);
      if (!checked.ok) {
        return checked;
      }
      if (!confirmed) {
        const docs = await store.listOwned(ownerId);
        if (docs.some((doc) => doc._id.toHexString() === id.toLowerCase())) {
          const warnings = duplicateWarnings(docs, checked.value, id);
          if (Object.keys(warnings).length > 0) {
            return { ok: false, warnings };
          }
        }
      }
      const found = await store.updateOwned(id, ownerId, checked.value, now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },

    archive(ownerId, id) {
      const at = now();
      return store.setArchivedOwned(id, ownerId, at, at);
    },

    async unarchive(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return { ok: false, notFound: true };
      }
      if (!doc.archivedAt) {
        return { ok: true };
      }
      const quota = await quotaFor(ownerId);
      if ((await capacityOf(ownerId, quota)) === 0) {
        return refusal(quota);
      }
      await store.setArchivedOwned(id, ownerId, null, now());
      if (await overshot(ownerId, quota)) {
        await store.setArchivedOwned(id, ownerId, doc.archivedAt, doc.updatedAt);
        return refusal(quota);
      }
      return { ok: true };
    },

    async remove(ownerId, id, hasInvoices) {
      if (!(await store.findOwned(id, ownerId))) {
        return "notFound";
      }
      if (await hasInvoices()) {
        return "hasInvoices";
      }
      return (await store.deleteOwned(id, ownerId)) ? "deleted" : "notFound";
    },
  };
}
