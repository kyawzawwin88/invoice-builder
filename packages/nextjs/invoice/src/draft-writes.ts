import type { OwnsCustomer } from "./issuance";
import type { LineItem } from "./line-items";
import { checkRecordIds, type ListSelectable } from "./record-selection";
import type { RecurringSource } from "./recurring-store";
import type { Settlement, SettlementValues } from "./settlement";
import { validateSettlement, type SettlementValidation } from "./settlement-rules";
import { isDraft, type InvoiceStore } from "./store";
import { computeTotals } from "./totals";
import { validateDraft, type FieldErrors, type FieldValues, type LineItemErrors } from "./validation";
import { english } from "./messages/errors";

export type Invalid = {
  ok: false;
  errors: FieldErrors;
  lineItemErrors: LineItemErrors;
  /** Submitted record ids that cannot be selected. */
  invalidRecordIds?: string[];
};
export type CreateResult = { ok: true; id: string } | Invalid;
/** `created` is false when the series already had its invoice for the period. */
export type SeriesDraftResult = { ok: true; id: string; created: boolean } | Invalid;
/** Why an edit or delete changed nothing. */
export type Locked = { ok: false; notFound: true } | { ok: false; notDraft: true };
export type UpdateResult = { ok: true } | Invalid | Locked;
export type DeleteResult = { ok: true } | Locked;

const NOT_FOUND: Locked = { ok: false, notFound: true };
const NOT_DRAFT: Locked = { ok: false, notDraft: true };

const NOT_OWNED: Invalid = {
  ok: false,
  errors: { customerId: english("ownCustomer") },
  lineItemErrors: {},
};

export interface DraftPorts {
  ownsCustomer: OwnsCustomer;
  /** Omitted by an app without a record selection: it stores no ids and accepts none. */
  listSelectable?: ListSelectable;
}

/** Undefined when none were submitted, which leaves what is stored alone. */
const checkSettlement = (values: SettlementValues | undefined, raw: FieldValues, now: Date) =>
  values && validateSettlement(values, raw.currency.trim(), now);

/** A new draft stores no settlement rather than a null one. */
const withoutNoSettlement = <Value extends { settlement?: Settlement | null }>({ settlement, ...value }: Value) => ({
  ...value,
  ...(settlement && { settlement }),
});

/**
 * Everything a save must pass, and what it then stores. The totals are computed here and every
 * record id is checked against the server's list; nothing the client sends is trusted for them.
 */
async function checkDraft(
  { ownsCustomer, listSelectable }: DraftPorts,
  ownerId: string,
  raw: FieldValues,
  lineItems: readonly LineItem[],
  recordIds: readonly string[],
  settlement?: SettlementValidation,
) {
  const checked = validateDraft(raw, lineItems);
  const records = await checkRecordIds(listSelectable, ownerId, raw.customerId.trim(), recordIds);
  const refused = records.invalid.length > 0 ? { invalidRecordIds: records.invalid } : {};
  if (!checked.ok || settlement?.ok === false) {
    return {
      ok: false as const,
      errors: { ...(!checked.ok && checked.errors), ...(settlement?.ok === false && settlement.errors) },
      lineItemErrors: checked.ok ? {} : checked.lineItemErrors,
      ...refused,
    };
  }
  if (!(await ownsCustomer(ownerId, checked.value.customerId))) {
    return NOT_OWNED;
  }
  if (records.invalid.length > 0) {
    return { ok: false as const, errors: {}, lineItemErrors: {}, ...refused };
  }
  const draft = checked.value;
  return {
    ok: true as const,
    value: {
      ...draft,
      totals: computeTotals(draft.lineItems, draft.currency, draft.taxRate),
      ...(listSelectable && { selectedRecordIds: records.unique }),
      ...(settlement && { settlement: settlement.value }),
    },
  };
}

/** The draft-only write refused: the invoice has left draft, or is gone. */
async function refusalOf(store: InvoiceStore, ownerId: string, id: string): Promise<Locked> {
  return (await store.findOwned(id, ownerId)) ? NOT_DRAFT : NOT_FOUND;
}

/** The writes that only a draft accepts. */
function draftOnlyWrites(store: InvoiceStore, ports: DraftPorts, now: () => Date) {
  return {
    async update(
      ownerId: string,
      id: string,
      raw: FieldValues,
      lineItems: readonly LineItem[] = [],
      recordIds: readonly string[] = [],
      settlement?: SettlementValues,
    ): Promise<UpdateResult> {
      // Asked first, so that an issued invoice is never answered with field errors.
      const doc = await store.findOwned(id, ownerId);
      if (!doc || !isDraft(doc)) {
        return doc ? NOT_DRAFT : NOT_FOUND;
      }
      const settled = checkSettlement(settlement, raw, now());
      const checked = await checkDraft(ports, ownerId, raw, lineItems, recordIds, settled);
      if (!checked.ok) {
        return checked;
      }
      const written = await store.updateOwned(id, ownerId, checked.value, now());
      return written ? { ok: true } : refusalOf(store, ownerId, id);
    },

    async delete(ownerId: string, id: string): Promise<DeleteResult> {
      return (await store.deleteOwned(id, ownerId)) ? { ok: true } : refusalOf(store, ownerId, id);
    },
  };
}

/** Creating, editing and deleting drafts. */
export function draftWrites(store: InvoiceStore, ports: DraftPorts, now: () => Date) {
  return {
    async create(
      ownerId: string,
      raw: FieldValues,
      lineItems: readonly LineItem[] = [],
      recordIds: readonly string[] = [],
      settlement?: SettlementValues,
    ): Promise<CreateResult> {
      const settled = checkSettlement(settlement, raw, now());
      const checked = await checkDraft(ports, ownerId, raw, lineItems, recordIds, settled);
      if (!checked.ok) {
        return checked;
      }
      const at = now();
      const id = await store.insert({ ...withoutNoSettlement(checked.value), ownerId, status: "draft", createdAt: at, updatedAt: at });
      return { ok: true, id };
    },

    /**
     * The draft of one recurring series and billing period, created once. An existing one is
     * returned as it is, so a retry keeps the user's edits.
     */
    async createForSeries(
      ownerId: string,
      source: RecurringSource,
      raw: FieldValues,
      lineItems: readonly LineItem[],
    ): Promise<SeriesDraftResult> {
      const existing = await store.findBySource(ownerId, source);
      if (existing) {
        return { ok: true, id: existing, created: false };
      }
      const checked = await checkDraft(ports, ownerId, raw, lineItems, []);
      if (!checked.ok) {
        return checked;
      }
      const at = now();
      const doc = { ...withoutNoSettlement(checked.value), ownerId, status: "draft" as const, createdAt: at, updatedAt: at };
      return { ok: true, ...(await store.insertForSource(doc, source)) };
    },
    ...draftOnlyWrites(store, ports, now),
  };
}
