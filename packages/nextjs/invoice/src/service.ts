import type { InvoiceRow } from "./status";
import type { InvoiceStore } from "./store";
import { validateInvoice, type FieldErrors, type FieldValues } from "./validation";

export type CreateResult = { ok: true; id: string } | { ok: false; errors: FieldErrors };
export type UpdateResult =
  | { ok: true }
  | { ok: false; errors: FieldErrors }
  | { ok: false; notFound: true };

/** Whether the customer belongs to the owner; the route layer supplies it so domains stay independent. */
export type OwnsCustomer = (ownerId: string, customerId: string) => Promise<boolean>;

/** Fail-closed port: no customer is owned until a real check is wired in. */
export const ownsNoCustomer: OwnsCustomer = async () => false;

const NOT_OWNED: FieldErrors = { customerId: "Choose one of your customers" };

export interface InvoiceService {
  create(ownerId: string, raw: FieldValues): Promise<CreateResult>;
  /** Creation date of each customer's most recent invoice, drafts included. */
  lastInvoiceDates(ownerId: string): Promise<Map<string, Date>>;
  /** The owner's invoices for one customer, newest first. */
  listForCustomer(ownerId: string, customerId: string): Promise<InvoiceRow[]>;
  hasInvoicesForCustomer(ownerId: string, customerId: string): Promise<boolean>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  update(ownerId: string, id: string, raw: FieldValues): Promise<UpdateResult>;
}

export function createInvoiceService(
  store: InvoiceStore,
  ownsCustomer: OwnsCustomer,
  now: () => Date = () => new Date(),
): InvoiceService {
  return {
    async create(ownerId, raw) {
      const checked = validateInvoice(raw);
      if (!checked.ok) {
        return checked;
      }
      if (!(await ownsCustomer(ownerId, checked.value.customerId))) {
        return { ok: false, errors: NOT_OWNED };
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

    async listForCustomer(ownerId, customerId) {
      const docs = await store.listForCustomer(ownerId, customerId);
      return docs.map((doc) => ({
        id: doc._id.toHexString(),
        status: doc.status,
        createdAt: doc.createdAt,
        amount: 0,
      }));
    },

    hasInvoicesForCustomer: (ownerId, customerId) => store.existsForCustomer(ownerId, customerId),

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
        taxRate: doc.taxRate == null ? "" : String(doc.taxRate),
        language: doc.language ?? "",
        reminderSchedule: doc.reminderSchedule ?? "",
      };
    },

    async update(ownerId, id, raw) {
      const checked = validateInvoice(raw);
      if (!checked.ok) {
        return checked;
      }
      if (!(await ownsCustomer(ownerId, checked.value.customerId))) {
        return { ok: false, errors: NOT_OWNED };
      }
      const found = await store.updateOwned(id, ownerId, checked.value, now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },
  };
}
