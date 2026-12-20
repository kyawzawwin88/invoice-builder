import { ObjectId } from "mongodb";
import { duplicateWarnings } from "./duplicates";
import { PLANS, type Plans } from "./plan";
import { classify } from "./import-classify";
import { createQuota, type Quota } from "./quota";
import { createContactMethods } from "./service-contacts";
import { createNotesTagsMethods } from "./service-notes-tags";
import type { CreateResult, CustomerOption, CustomerService, LimitReachedResult } from "./service-types";
import type { CustomerStore } from "./store";
import { skipTaxIdChecks, type TaxIdChecker } from "./tax-id";
import { NOT_CHECKED, type TaxIdCheck } from "./tax-id-status";
import { validateCustomer, type CustomerDetails, type FieldValues } from "./validation";

export type * from "./service-types";

function savedCheck(doc: CustomerDetails): TaxIdCheck {
  return doc.taxIdCheck ?? NOT_CHECKED;
}

export function toValues(doc: CustomerDetails): FieldValues {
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

/**
 * `plans` maps each plan id to its active customer limit; a workspace with no stored plan, or
 * an unknown one, uses `DEFAULT_PLAN`. A write that adds an active customer first takes a slot
 * from the store's per-workspace counter (see `createQuota`), so it cannot pass the limit.
 */
export function createCustomerService(
  store: CustomerStore,
  now: () => Date = () => new Date(),
  plans: Plans = PLANS,
  checkTaxId: TaxIdChecker = skipTaxIdChecks,
): CustomerService {
  const quota = createQuota(store, plans);
  const refusal = (limitReached: Quota): LimitReachedResult => ({ ok: false, limitReached });

  return {
    ...createContactMethods(store, now),
    ...createNotesTagsMethods(store, now),

    async create(ownerId, raw, confirmed = false) {
      const checked = validateCustomer(raw);
      if (!checked.ok) {
        return checked;
      }
      // Checked before taking a quota slot, so a slow service never holds one.
      const taxIdCheck = await checkTaxId(checked.value.billingAddress.country, checked.value.taxId);
      const plan = await quota.forOwner(ownerId);
      const _id = new ObjectId();
      const result = await quota.hold<CreateResult>(
        ownerId,
        plan,
        1,
        async () => {
          const warnings = confirmed
            ? {}
            : duplicateWarnings(await store.listOwned(ownerId), checked.value);
          if (Object.keys(warnings).length > 0) {
            return { value: { ok: false, warnings }, used: 0 };
          }
          const at = now();
          const id = await store.insert({ ...checked.value, taxIdCheck, _id, ownerId, createdAt: at, updatedAt: at });
          return { value: { ok: true, id, customer: toOption(id, checked.value) }, used: 1 };
        },
        () => store.countStored([_id]),
      );
      return result ?? refusal(plan);
    },

    async previewImport(ownerId, rows) {
      const capacity = await quota.remaining(ownerId, await quota.forOwner(ownerId));
      return (await classify(store, ownerId, rows, now(), capacity)).items;
    },

    async importCustomers(ownerId, rows) {
      const plan = await quota.forOwner(ownerId);
      for (;;) {
        const { items, accepted } = await classify(store, ownerId, rows, now(), await quota.remaining(ownerId, plan));
        if (accepted.length === 0) {
          return { created: 0, rows: items };
        }
        const done = await quota.hold(
          ownerId,
          plan,
          accepted.length,
          async () => {
            await store.insertMany(accepted);
            return { value: { created: accepted.length, rows: items }, used: accepted.length };
          },
          () => store.countStored(accepted.map((doc) => doc._id)),
        );
        // Null: another request took slots after the capacity was read; classify again against what is left.
        if (done) {
          return done;
        }
      }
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

    countActive: (ownerId) => store.countActive(ownerId),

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
      return doc ? { values: toValues(doc), archived: Boolean(doc.archivedAt), taxIdCheck: savedCheck(doc) } : null;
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
      const saved = await store.findOwned(id, ownerId);
      const { country } = checked.value.billingAddress;
      const previous = saved ? savedCheck(saved) : NOT_CHECKED;
      // A check that could not run is retried on the next save.
      const reuse =
        saved?.taxId === checked.value.taxId &&
        saved.billingAddress.country === country &&
        previous.status !== "unverified";
      const taxIdCheck = reuse ? previous : await checkTaxId(country, checked.value.taxId);
      const found = await store.updateOwned(id, ownerId, { ...checked.value, taxIdCheck }, now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },

    archive(ownerId, id) {
      return store.archiveOwned(id, ownerId, now());
    },

    async unarchive(ownerId, id) {
      const doc = await store.findOwned(id, ownerId);
      if (!doc) {
        return { ok: false, notFound: true };
      }
      if (!doc.archivedAt) {
        return { ok: true };
      }
      const plan = await quota.forOwner(ownerId);
      const result = await quota.hold<{ ok: true }>(
        ownerId,
        plan,
        1,
        async () => {
          const changed = await store.unarchiveOwned(id, ownerId, now());
          return { value: { ok: true }, used: changed ? 1 : 0 };
        },
        async () => ((await store.isActive(id, ownerId)) ? 1 : 0),
      );
      return result ?? refusal(plan);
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
