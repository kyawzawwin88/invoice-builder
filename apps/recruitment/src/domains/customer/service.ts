import type { CustomerStore } from "./store";
import {
  validateCustomer,
  type FieldErrors,
  type FieldValues,
} from "./validation";

export type CreateResult = { ok: true; id: string } | { ok: false; errors: FieldErrors };
export type UpdateResult =
  | { ok: true }
  | { ok: false; errors: FieldErrors }
  | { ok: false; notFound: true };

export interface CustomerService {
  create(ownerId: string, raw: FieldValues): Promise<CreateResult>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  update(ownerId: string, id: string, raw: FieldValues): Promise<UpdateResult>;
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
      return { ok: true, id };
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
