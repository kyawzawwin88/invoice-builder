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
}

export type CreateResult =
  | { ok: true; id: string; customer: CustomerOption }
  | { ok: false; errors: FieldErrors };
export type UpdateResult =
  | { ok: true }
  | { ok: false; errors: FieldErrors }
  | { ok: false; notFound: true };

export interface CustomerService {
  create(ownerId: string, raw: FieldValues): Promise<CreateResult>;
  list(ownerId: string): Promise<CustomerOption[]>;
  listSummaries(ownerId: string): Promise<CustomerSummary[]>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  update(ownerId: string, id: string, raw: FieldValues): Promise<UpdateResult>;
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
    async create(ownerId, raw) {
      const checked = validateCustomer(raw);
      if (!checked.ok) {
        return checked;
      }
      const at = now();
      const id = await store.insert({ ...checked.value, ownerId, createdAt: at, updatedAt: at });
      return { ok: true, id, customer: toOption(id, checked.value) };
    },

    async list(ownerId) {
      const docs = await store.listOwned(ownerId);
      return docs.map((doc) => toOption(doc._id.toHexString(), doc));
    },

    async listSummaries(ownerId) {
      const docs = await store.listOwned(ownerId);
      return docs.map((doc) => ({
        id: doc._id.toHexString(),
        name: doc.name,
        billingEmail: doc.billingEmail,
        currency: doc.defaultCurrency,
      }));
    },

    async get(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return null;
      }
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
    },

    async update(ownerId, id, raw) {
      const checked = validateCustomer(raw);
      if (!checked.ok) {
        return checked;
      }
      const found = await store.updateOwned(id, ownerId, checked.value, now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },
  };
}
