import type { InvoiceStore } from "./store";
import { validateInvoice, type FieldErrors, type FieldValues } from "./validation";

export type CreateResult = { ok: true; id: string } | { ok: false; errors: FieldErrors };
export type UpdateResult =
  | { ok: true }
  | { ok: false; errors: FieldErrors }
  | { ok: false; notFound: true };

export interface InvoiceService {
  create(ownerId: string, raw: FieldValues): Promise<CreateResult>;
  /** Creation date of each customer's most recent invoice, drafts included. */
  lastInvoiceDates(ownerId: string): Promise<Map<string, Date>>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  update(ownerId: string, id: string, raw: FieldValues): Promise<UpdateResult>;
}

export function createInvoiceService(
  store: InvoiceStore,
  now: () => Date = () => new Date(),
): InvoiceService {
  return {
    async create(ownerId, raw) {
      const checked = validateInvoice(raw);
      if (!checked.ok) {
        return checked;
      }
      const at = now();
      const id = await store.insert({
        ...checked.value,
        ownerId,
        status: "draft",
        createdAt: at,
        updatedAt: at,
      });
      return { ok: true, id };
    },

    async lastInvoiceDates(ownerId) {
      const groups = await store.lastCreatedByCustomer(ownerId);
      return new Map(groups.map((group) => [group.customerId, group.createdAt]));
    },

    async get(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return null;
      }
      return {
        customerId: doc.customerId,
        currency: doc.currency,
        paymentTerms: String(doc.paymentTerms),
        billingAddress: doc.billingAddress,
      };
    },

    async update(ownerId, id, raw) {
      const checked = validateInvoice(raw);
      if (!checked.ok) {
        return checked;
      }
      const found = await store.updateOwned(id, ownerId, checked.value, now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },
  };
}
