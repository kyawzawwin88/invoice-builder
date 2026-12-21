import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { clearFilters, isFiltered, listHref, type ListQuery } from "./list";

/** The search box; the sort and any active filter travel with it, so a search narrows the current view. */
export function SearchForm({ query }: Readonly<{ query: ListQuery }>) {
  return (
    <form action="/customers" method="get" role="search" className="ib-search">
      <label htmlFor="q">Search customers</label>
      <GlassInput
        id="q"
        name="q"
        type="search"
        defaultValue={query.q}
        placeholder="Search name, email or tag"
        autoComplete="off"
      />
      <input type="hidden" name="sort" value={query.sort} />
      <input type="hidden" name="dir" value={query.dir} />
      {query.archived ? <input type="hidden" name="archived" value="1" /> : null}
      {query.late ? <input type="hidden" name="late" value="1" /> : null}
      {query.tag ? <input type="hidden" name="tag" value={query.tag} /> : null}
      <GlassButton type="submit" variant="glass">Search</GlassButton>
    </form>
  );
}

interface ListFiltersProps {
  query: ListQuery;
  total: number;
  lateCount: number;
  archivedCount: number;
}

/** One-click views: everyone or late payers, and whether archived customers are included. */
export function ListFilters({ query, total, lateCount, archivedCount }: Readonly<ListFiltersProps>) {
  const showLate = lateCount > 0 || query.late;
  return (
    <div className="ib-list-filters">
      {showLate ? (
        <nav aria-label="Filter customers" className="ib-list-filters">
          <GlassButton href={listHref({ ...query, late: false })} current={!query.late}>
            All ({total})
          </GlassButton>
          <GlassButton href={listHref({ ...query, late: true })} current={query.late}>
            Late payers ({lateCount})
          </GlassButton>
        </nav>
      ) : null}
      {archivedCount > 0 || query.archived ? (
        <GlassButton href={listHref({ ...query, archived: !query.archived })}>
          {query.archived ? "Hide archived" : "Show archived"}
        </GlassButton>
      ) : null}
    </div>
  );
}

/** Says how much of the list is shown and why, with one link back to the full list. */
export function ListSummary({ query, shown, total }: Readonly<{ query: ListQuery; shown: number; total: number }>) {
  if (!isFiltered(query)) {
    return null;
  }
  return (
    <p className="ib-list-summary">
      Showing {shown} of {total}
      {query.late ? " · Late payers" : ""}
      {query.tag ? ` · Tag “${query.tag}”` : ""}
      {query.q ? ` · Search “${query.q}”` : ""} <a href={listHref(clearFilters(query))}>Clear filters</a>
    </p>
  );
}
