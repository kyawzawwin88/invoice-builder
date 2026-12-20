import { hasTag, MAX_TAG_LENGTH } from "./notes-tags";

export const SORT_KEYS = ["name", "outstanding", "lastInvoice"] as const;

export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

export interface ListQuery {
  q: string;
  sort: SortKey;
  dir: SortDir;
  /** Include archived customers; they are hidden unless the URL asks for them. */
  archived: boolean;
  /** Only customers with this tag, ignoring case; empty means no tag filter. */
  tag?: string;
  /** Only customers flagged as late payers. */
  late?: boolean;
}

export const MAX_SEARCH_LENGTH = 100;

/** The customer fields the list needs; the route layer supplies them. */
export interface CustomerSummary {
  id: string;
  name: string;
  billingEmail: string;
  currency: string;
  archived?: boolean;
  /** Internal labels; shown on the list and used to filter it, never on invoices. */
  tags?: string[];
  /** Carried for the CSV export; the list screen does not show them. */
  taxId?: string;
  /** Billing address, one line per part. */
  address?: string;
  createdAt?: Date;
}

export interface CustomerRow extends CustomerSummary {
  /** Total of issued unpaid invoices. Invoices cannot be issued yet, so this is always 0. */
  outstanding: number;
  /** Creation date of the customer's most recent invoice, or null when it has none. */
  lastInvoiceAt: Date | null;
  /** Flagged by the invoice domain's payment rule; the route layer supplies the ids. */
  latePayer: boolean;
}

type Param = string | string[] | undefined;

function first(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Whitelists the URL query; anything invalid falls back to no search, name, ascending. */
export function parseListQuery(params: Readonly<Record<string, Param>>): ListQuery {
  const sort = first(params.sort);
  return {
    q: (first(params.q) ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    sort: SORT_KEYS.find((key) => key === sort) ?? "name",
    dir: first(params.dir) === "desc" ? "desc" : "asc",
    archived: first(params.archived) === "1",
    tag: (first(params.tag) ?? "").trim().slice(0, MAX_TAG_LENGTH),
    late: first(params.late) === "1",
  };
}

export function toRows(
  customers: readonly CustomerSummary[],
  lastInvoices: ReadonlyMap<string, Date>,
  latePayers: ReadonlySet<string> = new Set(),
): CustomerRow[] {
  return customers.map((customer) => ({
    ...customer,
    outstanding: 0,
    lastInvoiceAt: lastInvoices.get(customer.id) ?? null,
    // Invoices store the lowercase hex id; customer ids may arrive in either case.
    latePayer: latePayers.has(customer.id.toLowerCase()),
  }));
}

/** Case-insensitive, trimmed substring match on name, billing email and tags. */
export function searchRows(rows: readonly CustomerRow[], term: string): CustomerRow[] {
  const needle = term.trim().toLowerCase();
  return rows.filter((row) =>
    [row.name, row.billingEmail, ...(row.tags ?? [])].some((field) => field.toLowerCase().includes(needle)),
  );
}

/** The header link for a sort key: the first click sorts ascending, a click on the active key flips it. */
export function sortHref(query: ListQuery, key: SortKey): string {
  const dir = query.sort === key && query.dir === "asc" ? "desc" : "asc";
  return listHref({ ...query, sort: key, dir });
}

function byName(a: CustomerRow, b: CustomerRow): number {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id);
}

/** Ties are ordered by name; customers without an invoice sort last in both directions. */
export function sortRows(rows: readonly CustomerRow[], sort: SortKey, dir: SortDir): CustomerRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sort === "name") {
      return sign * byName(a, b);
    }
    if (sort === "outstanding") {
      return sign * (a.outstanding - b.outstanding) || byName(a, b);
    }
    if (a.lastInvoiceAt === null || b.lastInvoiceAt === null) {
      return Number(a.lastInvoiceAt === null) - Number(b.lastInvoiceAt === null) || byName(a, b);
    }
    return sign * (a.lastInvoiceAt.getTime() - b.lastInvoiceAt.getTime()) || byName(a, b);
  });
}

/** Archived customers are left out unless the query asks for them. */
export function visibleCustomers(
  customers: readonly CustomerSummary[],
  query: ListQuery,
): CustomerSummary[] {
  return customers.filter((customer) => query.archived || !customer.archived);
}

/** Customers carrying `tag`, ignoring case; no tag keeps everyone. */
export function filterByTag<T extends { tags?: readonly string[] }>(rows: readonly T[], tag = ""): T[] {
  return tag ? rows.filter((row) => hasTag(row.tags, tag)) : [...rows];
}

/** How many of the customers the query makes visible are late payers, before any search. */
export function countLatePayers(
  customers: readonly CustomerSummary[],
  query: ListQuery,
  latePayers: ReadonlySet<string>,
): number {
  return toRows(visibleCustomers(customers, query), new Map(), latePayers).filter((row) => row.latePayer).length;
}

/** Whether a search, tag or late payer filter narrows the list. */
export function isFiltered(query: ListQuery): boolean {
  return Boolean(query.q || query.tag || query.late);
}

/** The same view with no search, tag or late payer filter; sort and archived stay. */
export function clearFilters(query: ListQuery): ListQuery {
  return { ...query, q: "", tag: "", late: false };
}

export function buildCustomerList(
  customers: readonly CustomerSummary[],
  lastInvoices: ReadonlyMap<string, Date>,
  query: ListQuery,
  latePayers: ReadonlySet<string> = new Set(),
): CustomerRow[] {
  const visible = visibleCustomers(customers, query);
  const searched = searchRows(toRows(filterByTag(visible, query.tag), lastInvoices, latePayers), query.q);
  const matching = query.late ? searched.filter((row) => row.latePayer) : searched;
  return sortRows(matching, query.sort, query.dir);
}

/** The currency code, not its symbol: one list mixes currencies, and `$` alone is ambiguous (DESIGN.md). */
export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code" }).format(amount);
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" });
}

/** The list URL for a query; defaults are omitted so the plain list keeps a clean address. */
export function listHref(query: ListQuery): string {
  const params = new URLSearchParams();
  if (query.q) {
    params.set("q", query.q);
  }
  params.set("sort", query.sort);
  params.set("dir", query.dir);
  if (query.archived) {
    params.set("archived", "1");
  }
  if (query.tag) {
    params.set("tag", query.tag);
  }
  if (query.late) {
    params.set("late", "1");
  }
  return `/customers?${params.toString()}`;
}
