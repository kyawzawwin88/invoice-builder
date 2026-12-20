import type { ReactNode } from "react";
import { ListTable } from "@invoice-builder/nextjs-app-shell";
import {
  formatAmount,
  formatDate,
  listHref,
  type CustomerRow,
  type ListQuery,
  type SortKey,
} from "./list";

const SORT_LABELS: Record<SortKey, string> = {
  name: "Name",
  outstanding: "Outstanding amount",
  lastInvoice: "Last invoice",
};

interface CustomerListProps {
  rows: readonly CustomerRow[];
  /** How many customers the user has before searching. */
  total: number;
  /** How many archived customers exist, shown or not. */
  archivedCount: number;
  query: ListQuery;
  /** Every tag in use, offered in the tag filter. */
  tags?: readonly string[];
  /** Action links shown beside the title, composed by the route. */
  actions?: ReactNode;
}

function ariaSort(query: ListQuery, key: SortKey) {
  if (query.sort !== key) {
    return undefined;
  }
  return query.dir === "asc" ? "ascending" : "descending";
}

function SortLinks({ query }: Readonly<{ query: ListQuery }>) {
  return (
    <nav className="ib-sort" aria-label="Sort customers">
      <span>Sort by</span>
      <ul>
        {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => {
          const active = query.sort === key;
          const dir = active && query.dir === "asc" ? "desc" : "asc";
          return (
            <li key={key}>
              <a
                href={listHref({ ...query, sort: key, dir })}
                aria-current={active ? "true" : undefined}
              >
                {SORT_LABELS[key]}
                {active ? (
                  <span aria-hidden="true">{query.dir === "asc" ? " ↑" : " ↓"}</span>
                ) : null}
                {active ? (
                  <span className="ib-visually-hidden">
                    {query.dir === "asc" ? ", ascending" : ", descending"}
                  </span>
                ) : null}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ArchivedToggle({ query }: Readonly<{ query: ListQuery }>) {
  return (
    <p>
      <a href={listHref({ ...query, archived: !query.archived })}>
        {query.archived ? "Hide archived" : "Show archived"}
      </a>
    </p>
  );
}

/** Presentational customer list: it renders what the route composed and holds no rules. */
export function CustomerList({ rows, total, archivedCount, query, tags = [], actions }: Readonly<CustomerListProps>) {
  const toggle = archivedCount > 0 || query.archived ? <ArchivedToggle query={query} /> : null;
  if (total === 0) {
    return (
      <ListTable title="Customers" actions={actions}>
        <section className="ib-empty">
          <h2>No customers yet</h2>
          <p>Add a customer to start building invoices for them.</p>
          <p>
            <a href="/customers/new">Add your first customer</a>
          </p>
          {toggle}
        </section>
      </ListTable>
    );
  }
  return (
    <ListTable
      title="Customers"
      actions={actions}
      toolbar={
        <>
            <form action="/customers" method="get" role="search" className="ib-search">
              <label htmlFor="q">Search customers</label>
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={query.q}
                placeholder="Name or email"
                autoComplete="off"
              />
              <label htmlFor="tag">Tag</label>
              <input
                id="tag"
                name="tag"
                type="search"
                list="tag-options"
                defaultValue={query.tag}
                placeholder="Any tag"
                autoComplete="off"
              />
              <datalist id="tag-options">
                {tags.map((tag) => (
                  <option key={tag} value={tag} />
                ))}
              </datalist>
              <input type="hidden" name="sort" value={query.sort} />
              <input type="hidden" name="dir" value={query.dir} />
              {query.archived ? <input type="hidden" name="archived" value="1" /> : null}
              <button type="submit">Search</button>
            </form>
          <SortLinks query={query} />
          {toggle}
        </>
      }
    >
      {rows.length === 0 ? (
        <section className="ib-empty">
          <h2>No customers match your search</h2>
          <p>
            Nothing matches
            {query.q ? ` “${query.q}”` : ""}
            {query.tag ? ` with the tag “${query.tag}”` : ""}. Check the spelling or try a shorter term.
          </p>
          <p>
            <a href={listHref({ ...query, q: "", tag: "" })}>Clear search</a>
          </p>
        </section>
      ) : (
        <table className="ib-table">
          <caption className="ib-visually-hidden">
            Customers, {rows.length} of {total} shown
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={ariaSort(query, "name")}>
                Name
              </th>
              <th scope="col">Email</th>
              <th scope="col" aria-sort={ariaSort(query, "outstanding")}>
                Outstanding
              </th>
              <th scope="col" aria-sort={ariaSort(query, "lastInvoice")}>
                Last invoice
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" data-label="Name">
                  <a href={`/customers/${row.id}`}>{row.name}</a>
                  {row.archived ? <span className="ib-badge ib-badge--neutral">Archived</span> : null}
                  {row.latePayer ? <span className="ib-badge ib-badge--critical">Late payer</span> : null}
                  {(row.tags ?? []).map((tag) => (
                    <a
                      key={tag}
                      href={listHref({ ...query, tag })}
                      className="ib-badge ib-badge--neutral"
                    >
                      {tag}
                    </a>
                  ))}
                </th>
                <td data-label="Email">{row.billingEmail}</td>
                <td data-label="Outstanding">{formatAmount(row.outstanding, row.currency)}</td>
                <td data-label="Last invoice">
                  {row.lastInvoiceAt ? formatDate(row.lastInvoiceAt) : "No invoices"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ListTable>
  );
}
