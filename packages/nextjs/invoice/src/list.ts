import { STATUS_BADGES, type InvoiceStatus } from "./status";
import type { InvoiceDoc } from "./store";
import { storedTotals, type InvoiceTotals } from "./totals";

/** One invoice as the invoice list shows it; the customer's name is added by the page that composes both domains. */
export interface InvoiceListRow {
  id: string;
  customerId: string;
  /** The name as issued; absent without a snapshot, when the page looks it up. */
  customerName?: string;
  /** Absent until a number is assigned. */
  number?: string;
  /** The issue date when there is one, else the creation date. */
  date: Date;
  status: InvoiceStatus;
  currency: string;
  /** In the invoice currency's minor units. */
  totals: InvoiceTotals;
}

export function listRowOf(doc: InvoiceDoc): InvoiceListRow {
  const shown = { ...doc, ...doc.snapshot };
  return {
    id: doc._id.toHexString(),
    customerId: shown.customerId,
    ...(doc.snapshot && { customerName: doc.snapshot.customerName }),
    ...(doc.number && { number: doc.number }),
    date: doc.issuedAt ?? doc.createdAt,
    status: doc.status,
    currency: shown.currency,
    totals: storedTotals(shown),
  };
}

/** Newest date first; Array sort is stable, so equal dates keep the store's newest-created-first order. */
export function newestFirst(a: Pick<InvoiceListRow, "date">, b: Pick<InvoiceListRow, "date">): number {
  return b.date.getTime() - a.date.getTime();
}

export const MAX_SEARCH_LENGTH = 100;

export interface InvoiceListQuery {
  /** Search text for the customer name or invoice number; empty means no search. */
  q: string;
  status?: InvoiceStatus;
}

type Param = string | string[] | undefined;

const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

/** Whitelists the URL query; a repeated parameter uses its first value and an unknown status is ignored. */
export function parseInvoiceQuery(params: Readonly<Record<string, Param>>): InvoiceListQuery {
  const status = first(params.status);
  return {
    q: (first(params.q) ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    status: (Object.keys(STATUS_BADGES) as InvoiceStatus[]).find((key) => key === status),
  };
}

/** Rows matching both the search (customer name or assigned number, ignoring case) and the status, in the order given. */
export function filterInvoices<Row extends Pick<InvoiceListRow, "number" | "status"> & { customerName: string }>(
  rows: readonly Row[],
  { q, status }: InvoiceListQuery,
): Row[] {
  const needle = q.toLowerCase();
  return rows.filter(
    (row) =>
      (!status || row.status === status) &&
      [row.customerName, row.number ?? ""].some((field) => field.toLowerCase().includes(needle)),
  );
}

export function isFiltered({ q, status }: InvoiceListQuery): boolean {
  return Boolean(q || status);
}

/** The list URL for a query; inactive values are omitted. */
export function invoiceListHref({ q, status }: InvoiceListQuery): string {
  const params = new URLSearchParams({ ...(q && { q }), ...(status && { status }) }).toString();
  return params ? `/invoices?${params}` : "/invoices";
}
