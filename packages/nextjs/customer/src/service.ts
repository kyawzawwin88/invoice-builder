import { duplicateWarnings } from "./duplicates";
import type { CustomerSummary } from "./list";
import type { CustomerStore } from "./store";
import {
  validateCustomer,
  type CustomerDetails,
  type FieldErrors,
  type FieldValues,
} from "./validation";

/** What an invoice copies from a customer: its defaults, with the billing address as display text. */
export interface CustomerOption {
  id: string;
  name: string;
  currency: string;
  paymentTerms: string;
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

export type CreateResult =
  | { ok: true; id: string; customer: CustomerOption }
  | { ok: false; errors: FieldErrors }
  | DuplicateResult;
export type UpdateResult =
  | { ok: true }
  | { ok: false; errors: FieldErrors }
  | DuplicateResult
  | { ok: false; notFound: true };

export interface CustomerService {
  /** Validation errors block; a duplicate name or email blocks too unless `confirmed` is true. */
  create(ownerId: string, raw: FieldValues, confirmed?: boolean): Promise<CreateResult>;
  /** Active customers for a picker, plus `keepId` when that customer is archived. */
  list(ownerId: string, keepId?: string): Promise<CustomerOption[]>;
  /** Every customer, archived ones flagged; the list page decides what to show. */
  listSummaries(ownerId: string): Promise<CustomerSummary[]>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  getDetail(ownerId: string, id: string): Promise<CustomerDetail | null>;
  /** False when the owner has no such customer. */
  archive(ownerId: string, id: string): Promise<boolean>;
  unarchive(ownerId: string, id: string): Promise<boolean>;
  remove(ownerId: string, id: string, hasInvoices: () => Promise<boolean>): Promise<RemoveResult>;
  update(
    ownerId: string,
    id: string,
    raw: FieldValues,
    confirmed?: boolean,
  ): Promise<UpdateResult>;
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
  };
}

function toOption(id: string, details: CustomerDetails): CustomerOption {
  const { line1, line2, city, region, postalCode, country } = details.billingAddress;
  return {
    id,
    name: details.name,
    currency: details.defaultCurrency,
    paymentTerms: String(details.defaultPaymentTerms),
    billingAddress: [line1, line2, [city, region, postalCode].filter(Boolean).join(" "), country]
      .filter(Boolean)
      .join("\n"),
  };
}

export function createCustomerService(
  store: CustomerStore,
  now: () => Date = () => new Date(),
): CustomerService {
  return {
    async create(ownerId, raw, confirmed = false) {
      const checked = validateCustomer(raw);
      if (!checked.ok) {
        return checked;
      }
      const warnings = confirmed
        ? {}
        : duplicateWarnings(await store.listOwned(ownerId), checked.value);
      if (Object.keys(warnings).length > 0) {
        return { ok: false, warnings };
      }
      const at = now();
      const id = await store.insert({ ...checked.value, ownerId, createdAt: at, updatedAt: at });
      return { ok: true, id, customer: toOption(id, checked.value) };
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

    unarchive: (ownerId, id) => store.setArchivedOwned(id, ownerId, null, now()),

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
