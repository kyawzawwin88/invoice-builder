export const SORT_KEYS = ["name", "outstanding", "lastInvoice"] as const;

export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

export interface ListQuery {
  q: string;
  sort: SortKey;
  dir: SortDir;
  /** Include archived customers; they are hidden unless the URL asks for them. */
  archived: boolean;
}

export const MAX_SEARCH_LENGTH = 100;

/** The customer fields the list needs; the route layer supplies them. */
export interface CustomerSummary {
  id: string;
  name: string;
  billingEmail: string;
  currency: string;
  archived?: boolean;
}

export interface CustomerRow extends CustomerSummary {
  /** Total of issued unpaid invoices. Invoices cannot be issued yet, so this is always 0. */
  outstanding: number;
  /** Creation date of the customer's most recent invoice, or null when it has none. */
  lastInvoiceAt: Date | null;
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
  };
}

export function toRows(
  customers: readonly CustomerSummary[],
  lastInvoices: ReadonlyMap<string, Date>,
): CustomerRow[] {
  return customers.map((customer) => ({
    ...customer,
    outstanding: 0,
    lastInvoiceAt: lastInvoices.get(customer.id) ?? null,
  }));
}

/** Case-insensitive, trimmed substring match on name and billing email. */
export function searchRows(rows: readonly CustomerRow[], term: string): CustomerRow[] {
  const needle = term.trim().toLowerCase();
  return rows.filter(
    (row) =>
      row.name.toLowerCase().includes(needle) || row.billingEmail.toLowerCase().includes(needle),
  );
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

export function buildCustomerList(
  customers: readonly CustomerSummary[],
  lastInvoices: ReadonlyMap<string, Date>,
  query: ListQuery,
): CustomerRow[] {
  const visible = visibleCustomers(customers, query);
  return sortRows(searchRows(toRows(visible, lastInvoices), query.q), query.sort, query.dir);
}

export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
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
  return `/customers?${params.toString()}`;
}
