import type { OwnsCustomer } from "./issuance";
import type { LineItem } from "./line-items";
import { checkRecordIds, type ListSelectable } from "./record-selection";
import type { RecurringSource } from "./recurring-store";
import type { InvoiceStore } from "./store";
import { computeTotals } from "./totals";
import { validateDraft, type FieldErrors, type FieldValues, type LineItemErrors } from "./validation";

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
export type UpdateResult = { ok: true } | Invalid | { ok: false; notFound: true };

const NOT_OWNED: Invalid = {
  ok: false,
  errors: { customerId: "Choose one of your customers" },
  lineItemErrors: {},
};

export interface DraftPorts {
  ownsCustomer: OwnsCustomer;
  /** Omitted by an app without a record selection: it stores no ids and accepts none. */
  listSelectable?: ListSelectable;
}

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
) {
  const checked = validateDraft(raw, lineItems);
  const records = await checkRecordIds(listSelectable, ownerId, raw.customerId.trim(), recordIds);
  const refused = records.invalid.length > 0 ? { invalidRecordIds: records.invalid } : {};
  if (!checked.ok) {
    return { ...checked, ...refused };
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
    },
  };
}

/** Creating and editing drafts. */
export function draftWrites(store: InvoiceStore, ports: DraftPorts, now: () => Date) {
  return {
    async create(
      ownerId: string,
      raw: FieldValues,
      lineItems: readonly LineItem[] = [],
      recordIds: readonly string[] = [],
    ): Promise<CreateResult> {
      const checked = await checkDraft(ports, ownerId, raw, lineItems, recordIds);
      if (!checked.ok) {
        return checked;
      }
      const at = now();
      const id = await store.insert({ ...checked.value, ownerId, status: "draft", createdAt: at, updatedAt: at });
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
      const doc = { ...checked.value, ownerId, status: "draft" as const, createdAt: at, updatedAt: at };
      return { ok: true, ...(await store.insertForSource(doc, source)) };
    },

    async update(
      ownerId: string,
      id: string,
      raw: FieldValues,
      lineItems: readonly LineItem[] = [],
      recordIds: readonly string[] = [],
    ): Promise<UpdateResult> {
      const checked = await checkDraft(ports, ownerId, raw, lineItems, recordIds);
      if (!checked.ok) {
        return checked;
      }
      const found = await store.updateOwned(id, ownerId, checked.value, now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },
  };
}
