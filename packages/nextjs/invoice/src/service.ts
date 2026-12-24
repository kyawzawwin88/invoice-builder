import {
  paymentInsightsOf,
  type OpenSample,
  type PaidSample,
  type PaymentInsights,
} from "./payment-insights";
import { assignNumber, type AssignmentResult } from "./assign-number";
import { detailOf, fieldValuesOf, type InvoiceDetailData } from "./detail";
import { daysPast, type InvoiceRow, type InvoiceStatus } from "./status";
import type { InvoiceStore, PaymentRecord } from "./store";
import { checkIssuance, type IssuanceCheck, type OwnsCustomer } from "./issuance";
import { lineItemsOf, type LineItem } from "./line-items";
import { listRowOf, newestFirst, type InvoiceListRow } from "./list";
import { computeTotals, storedTotals, type InvoiceTotals } from "./totals";
import { validateDraft, type DraftDetails, type FieldErrors, type FieldValues, type LineItemErrors } from "./validation";

type Invalid = { ok: false; errors: FieldErrors; lineItemErrors: LineItemErrors };
export type CreateResult = { ok: true; id: string } | Invalid;
export type UpdateResult =
  | { ok: true }
  | Invalid
  | { ok: false; notFound: true };

export type { OwnsCustomer };

/** Fail-closed port: no customer is owned until a real check is wired in. */
export const ownsNoCustomer: OwnsCustomer = async () => false;

const NOT_OWNED: Invalid = {
  ok: false,
  errors: { customerId: "Choose one of your customers" },
  lineItemErrors: {},
};

export interface InvoiceService {
  create(ownerId: string, raw: FieldValues, lineItems?: readonly LineItem[]): Promise<CreateResult>;
  /** Creation date of each customer's most recent invoice, drafts included. */
  lastInvoiceDates(ownerId: string): Promise<Map<string, Date>>;
  /** The owner's invoices for one customer, newest first. */
  listForCustomer(ownerId: string, customerId: string): Promise<InvoiceRow[]>;
  /** Every invoice the owner has in this app, newest date first, with its stored (or recomputed) totals. */
  list(ownerId: string): Promise<InvoiceListRow[]>;
  /** How many invoices the owner has, whatever their status. */
  count(ownerId: string): Promise<number>;
  hasInvoicesForCustomer(ownerId: string, customerId: string): Promise<boolean>;
  /** Payment behaviour of one customer, from the owner's own issued invoices only. */
  paymentInsights(ownerId: string, customerId: string): Promise<PaymentInsights>;
  /** Ids of the owner's customers flagged as late payers, from one query. */
  latePayerIds(ownerId: string): Promise<Set<string>>;
  /** Changes the status, stamping the paid date on the change into paid and clearing it on any other status; false when not found. */
  setStatus(ownerId: string, id: string, status: InvoiceStatus): Promise<boolean>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  /** Everything the read-only page shows, from one owner-scoped read; null when not found. */
  detail(ownerId: string, id: string): Promise<InvoiceDetailData | null>;
  /** The draft's rows as form text; empty for a draft saved before line items existed or one that is not found. */
  lineItems(ownerId: string, id: string): Promise<LineItem[]>;
  /** The draft's stored totals, or the totals of its rows when it was saved before totals existed; null when not found. */
  totals(ownerId: string, id: string): Promise<InvoiceTotals | null>;
  /** Whether the stored draft can be issued, with every reason it cannot; changes nothing. */
  issuanceCheck(ownerId: string, id: string): Promise<IssuanceCheck>;
  /**
   * Gives a ready draft its number, issue date and due date, once; repeating it returns the same
   * values. Refused with the issuance check's reason. The status does not change.
   */
  assignNumber(ownerId: string, id: string): Promise<AssignmentResult>;
  update(
    ownerId: string,
    id: string,
    raw: FieldValues,
    lineItems?: readonly LineItem[],
  ): Promise<UpdateResult>;
}

interface Samples {
  paid: PaidSample[];
  open: OpenSample[];
}

/** Paid invoices need all three dates and open ones a due date; the rest are left out, never guessed. */
function samplesOf(records: readonly Omit<PaymentRecord, "customerId">[]): Samples {
  const samples: Samples = { paid: [], open: [] };
  for (const { status, issuedAt, dueDate, paidAt } of records) {
    if (status === "paid" && issuedAt && dueDate && paidAt) {
      samples.paid.push({ issuedAt, dueDate, paidAt });
    } else if (status !== "paid" && dueDate) {
      samples.open.push({ dueDate });
    }
  }
  return samples;
}

type Clock = () => Date;

function summaries(store: InvoiceStore, now: Clock) {
  return {
    async lastInvoiceDates(ownerId: string) {
      const groups = await store.lastCreatedByCustomer(ownerId);
      return new Map(groups.map((group) => [group.customerId, group.createdAt]));
    },

    async listForCustomer(ownerId: string, customerId: string) {
      const docs = await store.listForCustomer(ownerId, customerId);
      return docs.map((doc) => ({
        id: doc._id.toHexString(),
        status: doc.status,
        createdAt: doc.createdAt,
        ...(doc.issuedAt && { issuedAt: doc.issuedAt }),
        ...(doc.dueDate && { dueDate: doc.dueDate }),
        ...(doc.dueDate && doc.status === "overdue" && { daysOverdue: daysPast(doc.dueDate, now()) }),
        amount: 0,
      }));
    },

    async list(ownerId: string) {
      return (await store.listOwned(ownerId)).map(listRowOf).sort(newestFirst);
    },

    count: (ownerId: string) => store.countOwned(ownerId),

    hasInvoicesForCustomer: (ownerId: string, customerId: string) =>
      store.existsForCustomer(ownerId, customerId),
  };
}

function insights(store: InvoiceStore, now: Clock) {
  return {
    async paymentInsights(ownerId: string, customerId: string) {
      const { paid, open } = samplesOf(await store.paymentRecords(ownerId, customerId));
      return paymentInsightsOf(paid, open, now());
    },

    async latePayerIds(ownerId: string) {
      const at = now();
      const late = new Set<string>();
      for (const { customerId, records } of await store.paymentRecordsByCustomer(ownerId)) {
        const { paid, open } = samplesOf(records);
        if (paymentInsightsOf(paid, open, at).latePayer) {
          late.add(customerId);
        }
      }
      return late;
    },
  };
}

function drafts(store: InvoiceStore) {
  return {
    async detail(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? detailOf(doc) : null;
    },

    async get(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? fieldValuesOf(doc) : null;
    },

    async lineItems(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? lineItemsOf(doc) : [];
    },

    async totals(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? storedTotals(doc) : null;
    },
  };
}

/** The validated draft plus the totals the server computes from it; nothing the client sends is trusted for them. */
function withTotals(draft: DraftDetails) {
  return { ...draft, totals: computeTotals(draft.lineItems, draft.currency, draft.taxRate) };
}

export function createInvoiceService(
  store: InvoiceStore,
  ownsCustomer: OwnsCustomer,
  now: Clock = () => new Date(),
): InvoiceService {
  return {
    ...summaries(store, now),
    ...insights(store, now),
    ...drafts(store),
    issuanceCheck: (ownerId, id) => checkIssuance(store, ownsCustomer, ownerId, id),
    assignNumber: (ownerId, id) => assignNumber(store, ownsCustomer, now, ownerId, id),

    async create(ownerId, raw, lineItems = []) {
      const checked = validateDraft(raw, lineItems);
      if (!checked.ok) {
        return checked;
      }
      if (!(await ownsCustomer(ownerId, checked.value.customerId))) {
        return NOT_OWNED;
      }
      const at = now();
      const id = await store.insert({
        ...withTotals(checked.value),
        ownerId,
        status: "draft",
        createdAt: at,
        updatedAt: at,
      });
      return { ok: true, id };
    },

    async setStatus(ownerId, id, status) {
      return store.setStatusOwned(id, ownerId, status, now());
    },

    async update(ownerId, id, raw, lineItems = []) {
      const checked = validateDraft(raw, lineItems);
      if (!checked.ok) {
        return checked;
      }
      if (!(await ownsCustomer(ownerId, checked.value.customerId))) {
        return NOT_OWNED;
      }
      const found = await store.updateOwned(id, ownerId, withTotals(checked.value), now());
      return found ? { ok: true } : { ok: false, notFound: true };
    },
  };
}
