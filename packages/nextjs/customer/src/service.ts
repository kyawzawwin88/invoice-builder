import { duplicateWarnings } from "./duplicates";
import { DEFAULT_PLAN, PLANS, type Plans } from "./plan";
import { classify, overLimit } from "./import-classify";
import { createContactMethods } from "./service-contacts";
import { createNotesTagsMethods } from "./service-notes-tags";
import type { CustomerOption, CustomerService, LimitReachedResult } from "./service-types";
import type { CustomerStore } from "./store";
import { validateCustomer, type CustomerDetails, type FieldValues } from "./validation";

export type * from "./service-types";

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
    ...createContactMethods(store, now),
    ...createNotesTagsMethods(store, now),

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
