import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { invoiceListHref, MAX_SEARCH_LENGTH, type InvoiceListQuery } from "./list";
import { STATUS_BADGES } from "./status";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  ...Object.entries(STATUS_BADGES).map(([value, { label }]) => ({ value, label })),
];

/** One GET form, so submitting a new search or status carries the other along in the URL. */
export function FilterForm({ query }: Readonly<{ query: InvoiceListQuery }>) {
  return (
    // Keyed by the selection: the controls are uncontrolled, so a client-side navigation must remount them.
    <form key={invoiceListHref(query)} action="/invoices" method="get" role="search" className="ib-search">
      <GlassInput
        id="q"
        aria-label="Search invoices"
        name="q"
        type="search"
        defaultValue={query.q}
        maxLength={MAX_SEARCH_LENGTH}
        placeholder="Search customer or number"
        autoComplete="off"
      />
      <GlassSelect label="Status" name="status" options={STATUS_OPTIONS} defaultValue={query.status ?? ""} />
      <GlassButton type="submit" variant="glass">Search</GlassButton>
    </form>
  );
}

/** Says how much of the list is shown and why, with one link back to the full list. */
export function FilterSummary({ query, shown, total }: Readonly<{ query: InvoiceListQuery; shown: number; total: number }>) {
  return (
    <p className="ib-list-summary">
      Showing {shown} of {total}
      {query.status ? ` · ${STATUS_BADGES[query.status].label}` : ""}
      {query.q ? ` · Search “${query.q}”` : ""} <a href={invoiceListHref({ q: "" })}>Clear filters</a>
    </p>
  );
}
