import {
  paymentInsightsOf,
  type PaymentInsights,
} from "./payment-insights";
import { customerRowOf, rowsByCustomer } from "./customer-rows";
import { unbilledOnly, type BillingText } from "./billing";
import { samplesOf } from "./insight-samples";
import { assignNumber, type AssignmentResult } from "./assign-number";
import { issueInvoice, type CustomerName, type IssueResult } from "./issue";
import { detailOf, fieldValuesOf, type InvoiceDetailData } from "./detail";
import type { InvoiceRow, InvoiceStatus } from "./status";
import type { InvoiceStore } from "./store";
import { checkIssuance, type IssuanceCheck, type OwnsCustomer } from "./issuance";
import { lineItemsOf, type LineItem } from "./line-items";
import { listRowOf, newestFirst, type InvoiceListRow } from "./list";
import { storedTotals, type InvoiceTotals } from "./totals";
import { draftWrites, type CreateResult, type DeleteResult, type SeriesDraftResult, type UpdateResult } from "./draft-writes";
import type { RecurringSource } from "./recurring-store";
import { settlementValuesOf, type SettlementValues } from "./settlement";
import type { ListSelectable } from "./record-selection";
import type { FieldValues } from "./validation";
import { voidInvoice, type VoidResult } from "./record-void";
import { recordPayment, type RecordPaymentResult } from "./record-payment";
import { reversePayment, type ReversalResult } from "./record-reversal";
import type { PaymentValues } from "./payment-rules";

export type { CreateResult, DeleteResult, UpdateResult };
export type { CustomerName, IssueResult, OwnsCustomer };

/** Fail-closed port: no customer is owned until a real check is wired in. */
export const ownsNoCustomer: OwnsCustomer = async () => false;

/** Fail-closed port: no customer has a name, so nothing is issued until a real lookup is wired in. */
export const noCustomerName: CustomerName = async () => null;

export interface InvoiceService {
  create(
    ownerId: string,
    raw: FieldValues,
    lineItems?: readonly LineItem[],
    recordIds?: readonly string[],
    settlement?: SettlementValues,
  ): Promise<CreateResult>;
  /** The one draft of a recurring series and billing period, created if it does not exist yet. */
  createForSeries(ownerId: string, source: RecurringSource, raw: FieldValues, lineItems: readonly LineItem[]): Promise<SeriesDraftResult>;
  /** Creation date of each customer's most recent invoice, drafts included. */
  lastInvoiceDates(ownerId: string): Promise<Map<string, Date>>;
  /** The owner's invoices for one customer, newest first. */
  listForCustomer(ownerId: string, customerId: string): Promise<InvoiceRow[]>;
  /** The open invoices of every customer of the owner that has any, from one query. */
  openRowsByCustomer(ownerId: string): Promise<Map<string, InvoiceRow[]>>;
  /** Every invoice the owner has in this app, newest date first, with its stored (or recomputed) totals. */
  list(ownerId: string): Promise<InvoiceListRow[]>;
  /** How many invoices the owner has, whatever their status. */
  count(ownerId: string): Promise<number>;
  hasInvoicesForCustomer(ownerId: string, customerId: string): Promise<boolean>;
  /** Payment behaviour of one customer, from the owner's own issued invoices only. */
  paymentInsights(ownerId: string, customerId: string): Promise<PaymentInsights>;
  /** Ids of the owner's customers flagged as late payers, from one query. */
  latePayerIds(ownerId: string): Promise<Set<string>>;
  /** Changes the status, stamping the paid date on the change into paid and clearing it on any other status. False when not found or void, and for void itself. */
  setStatus(ownerId: string, id: string, status: InvoiceStatus): Promise<boolean>;
  get(ownerId: string, id: string): Promise<FieldValues | null>;
  /** Everything the read-only page shows, from one owner-scoped read; null when not found. */
  detail(ownerId: string, id: string): Promise<InvoiceDetailData | null>;
  /** The draft's rows as form text; empty for a draft saved before line items existed or one that is not found. */
  lineItems(ownerId: string, id: string): Promise<LineItem[]>;
  /** The record ids chosen on the draft; empty when none were stored or it is not found. */
  selectedRecordIds(ownerId: string, id: string): Promise<string[]>;
  /** The draft's settlement as form text; all empty when it has none or is not found. */
  settlementValues(ownerId: string, id: string): Promise<SettlementValues>;
  /** The draft's stored totals, or the totals of its rows when it was saved before totals existed; null when not found. */
  totals(ownerId: string, id: string): Promise<InvoiceTotals | null>;
  /** Whether the stored draft can be issued, with every reason it cannot; changes nothing. */
  issuanceCheck(ownerId: string, id: string): Promise<IssuanceCheck>;
  /**
   * Gives a ready draft its number, issue date and due date, once; repeating it returns the same
   * values. Refused with the issuance check's reason. The status does not change.
   */
  assignNumber(ownerId: string, id: string): Promise<AssignmentResult>;
  /**
   * Issues a ready draft, keeping a snapshot of what was issued; repeating it returns the same
   * values. Refused with the issuance check's reason.
   */
  issue(ownerId: string, id: string): Promise<IssueResult>;
  /**
   * Records a manual payment on an issued, unpaid invoice, once however often it is submitted. The
   * payment that settles the balance marks the invoice paid.
   */
  recordPayment(ownerId: string, id: string, values: PaymentValues): Promise<RecordPaymentResult>;
  /**
   * Reverses a recorded payment in full, once however often it is submitted. `payment` is its key.
   * An invoice that the payments had settled becomes open again.
   */
  reversePayment(ownerId: string, id: string, payment: string, reason: string): Promise<ReversalResult>;
  /** Voids an issued invoice that has no payment and is not paid, keeping everything else on it. */
  voidInvoice(ownerId: string, id: string, reason: string): Promise<VoidResult>;
  /** Removes a draft permanently; anything else is refused and kept. */
  delete(ownerId: string, id: string): Promise<DeleteResult>;
  /** Saves an edit of a draft; anything else is refused and unchanged. */
  update(
    ownerId: string,
    id: string,
    raw: FieldValues,
    lineItems?: readonly LineItem[],
    recordIds?: readonly string[],
    settlement?: SettlementValues,
  ): Promise<UpdateResult>;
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
      const at = now();
      return docs.map((doc) => customerRowOf(doc, at));
    },

    async openRowsByCustomer(ownerId: string) {
      return rowsByCustomer(await store.listOpen(ownerId), now());
    },

    async list(ownerId: string) {
      const docs = await store.listOwned(ownerId);
      const at = now();
      return docs.map((doc) => listRowOf(doc, at)).sort(newestFirst);
    },

    count: (ownerId: string) => store.countOwned(ownerId),

    hasInvoicesForCustomer: (ownerId: string, customerId: string) =>
      store.existsForCustomer(ownerId, customerId),
  };
}

function insights(store: InvoiceStore, now: Clock) {
  return {
    async paymentInsights(ownerId: string, customerId: string) {
      const { paid, open, lastPaymentAt } = samplesOf(await store.paymentRecords(ownerId, customerId));
      return paymentInsightsOf(paid, open, now(), lastPaymentAt);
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

function drafts(store: InvoiceStore, now: Clock) {
  return {
    async detail(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? detailOf(doc, now()) : null;
    },

    async get(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? fieldValuesOf(doc) : null;
    },

    async lineItems(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? lineItemsOf(doc) : [];
    },

    async selectedRecordIds(ownerId: string, id: string) {
      return (await store.findOwned(id, ownerId))?.selectedRecordIds ?? [];
    },

    async settlementValues(ownerId: string, id: string) {
      return settlementValuesOf((await store.findOwned(id, ownerId))?.settlement);
    },

    async totals(ownerId: string, id: string) {
      const doc = await store.findOwned(id, ownerId);
      return doc ? storedTotals(doc) : null;
    },
  };
}

export function createInvoiceService(
  store: InvoiceStore,
  ownsCustomer: OwnsCustomer,
  now: Clock = () => new Date(),
  listSelectable?: ListSelectable,
  customerName: CustomerName = noCustomerName,
  billingText?: BillingText,
): InvoiceService {
  const check = { store, ownsCustomer, billingText };
  const selectable = listSelectable && unbilledOnly(store, listSelectable);
  return {
    ...summaries(store, now),
    ...insights(store, now),
    ...drafts(store, now),
    ...draftWrites(store, { ownsCustomer, listSelectable: selectable }, now),
    issuanceCheck: (ownerId, id) => checkIssuance(check, ownerId, id),
    assignNumber: (ownerId, id) => assignNumber(check, now, ownerId, id),

    issue: (ownerId, id) => issueInvoice({ ...check, customerName, now }, ownerId, id),

    recordPayment: (ownerId, id, values) => recordPayment(store, now, ownerId, id, values),
    reversePayment: (ownerId, id, payment, reason) => reversePayment(store, now, ownerId, id, payment, reason),
    voidInvoice: (ownerId, id, reason) => voidInvoice(store, now, ownerId, id, reason),

    async setStatus(ownerId, id, status) {
      return store.setStatusOwned(id, ownerId, status, now());
    },
  };
}
