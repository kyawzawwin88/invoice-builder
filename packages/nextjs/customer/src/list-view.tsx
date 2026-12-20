import type { ReactNode } from "react";
import { GlassButton, ListTable, SortableHeader } from "@invoice-builder/nextjs-app-shell";
import {
  formatAmount,
  formatDate,
  listHref,
  sortHref,
  type CustomerRow,
  type ListQuery,
  type SortKey,
} from "./list";

interface CustomerListProps {
  rows: readonly CustomerRow[];
  /** How many customers the user has before searching. */
  total: number;
  /** How many archived customers exist, shown or not. */
  archivedCount: number;
  query: ListQuery;
  /** Action links shown beside the title, composed by the route. */
  actions?: ReactNode;
}

function SortHeader({ query, sortKey, label }: Readonly<{ query: ListQuery; sortKey: SortKey; label: string }>) {
  return (
    <SortableHeader
      label={label}
      href={sortHref(query, sortKey)}
      direction={query.sort === sortKey ? query.dir : undefined}
    />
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

function SearchForm({ query }: Readonly<{ query: ListQuery }>) {
  return (
    <form action="/customers" method="get" role="search" className="ib-search">
      <label htmlFor="q">Search customers</label>
      <input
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
      <GlassButton type="submit">Search</GlassButton>
    </form>
  );
}

function NoMatches({ query }: Readonly<{ query: ListQuery }>) {
  return (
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
  );
}

function CustomerRowView({ row, query }: Readonly<{ row: CustomerRow; query: ListQuery }>) {
  return (
    <tr>
      <th scope="row" data-label="Name">
        <a href={`/customers/${row.id}`}>{row.name}</a>
        {row.archived ? <span className="ib-badge ib-badge--neutral">Archived</span> : null}
        {row.latePayer ? <span className="ib-badge ib-badge--critical">Late payer</span> : null}
        {(row.tags ?? []).map((tag) => (
          <a key={tag} href={listHref({ ...query, tag })} className="ib-badge ib-badge--neutral">
            {tag}
          </a>
        ))}
      </th>
      <td data-label="Email">{row.billingEmail}</td>
      <td data-label="Outstanding">{formatAmount(row.outstanding, row.currency)}</td>
      <td data-label="Last invoice">{row.lastInvoiceAt ? formatDate(row.lastInvoiceAt) : "No invoices"}</td>
    </tr>
  );
}

function CustomerTable({ rows, total, query }: Readonly<{ rows: readonly CustomerRow[]; total: number; query: ListQuery }>) {
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">
        Customers, {rows.length} of {total} shown
      </caption>
      <thead>
        <tr>
          <SortHeader query={query} sortKey="name" label="Name" />
          <th scope="col">Email</th>
          <SortHeader query={query} sortKey="outstanding" label="Outstanding" />
          <SortHeader query={query} sortKey="lastInvoice" label="Last invoice" />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <CustomerRowView key={row.id} row={row} query={query} />
        ))}
      </tbody>
    </table>
  );
}

/** Presentational customer list: it renders what the route composed and holds no rules. */
export function CustomerList({ rows, total, archivedCount, query, actions }: Readonly<CustomerListProps>) {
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
          <SearchForm query={query} />
          {toggle}
        </>
      }
    >
      {rows.length === 0 ? <NoMatches query={query} /> : <CustomerTable rows={rows} total={total} query={query} />}
    </ListTable>
  );
}
