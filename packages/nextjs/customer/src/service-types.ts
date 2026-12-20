import type { Contact, ContactErrors, ContactValues } from "./contacts";
import type { ImportRow } from "./import";
import type { TaxIdCheck } from "./tax-id-status";
import type { CustomerSummary } from "./list";
import type { Note } from "./notes-tags";
import type { CustomerLimit } from "./plan";
import type { FieldErrors, FieldValues } from "./validation";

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
  taxIdCheck: TaxIdCheck;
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
  /** How many active (non-archived) customers the owner has; the dashboard total. */
  countActive(ownerId: string): Promise<number>;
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
