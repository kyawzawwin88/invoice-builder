import type { ReactNode } from "react";
import { ListTable, SortableHeader } from "@invoice-builder/nextjs-app-shell";
import {
  clearFilters,
  formatDate,
  listHref,
  sortHref,
  type CustomerRow,
  type ListQuery,
  type SortKey,
} from "./list";
import { ListFilters, ListSummary, SearchForm } from "./list-filters";

interface CustomerListProps {
  rows: readonly CustomerRow[];
  /** How many customers the user has before searching. */
  total: number;
  /** How many archived customers exist, shown or not. */
  archivedCount: number;
  /** How many of `total` are late payers, whatever the search. */
  lateCount?: number;
  query: ListQuery;
  /** Action links shown beside the title, composed by the route. */
  actions?: ReactNode;
}

interface SortHeaderProps {
  query: ListQuery;
  sortKey: SortKey;
  label: string;
  numeric?: boolean;
}

function SortHeader({ query, sortKey, label, numeric }: Readonly<SortHeaderProps>) {
  return (
    <SortableHeader
      label={label}
      numeric={numeric}
      href={sortHref(query, sortKey)}
      direction={query.sort === sortKey ? query.dir : undefined}
    />
  );
}

function NoMatches({ query }: Readonly<{ query: ListQuery }>) {
  return (
    <section className="ib-empty">
      <h2>No customers match your search</h2>
      <p>
        Nothing matches
        {query.q ? ` “${query.q}”` : ""}
        {query.tag ? ` with the tag “${query.tag}”` : ""}
        {query.late ? " among late payers" : ""}. Check the spelling or try a shorter term.
      </p>
      <p>
        <a href={listHref(clearFilters(query))}>Clear search</a>
      </p>
    </section>
  );
}

function CustomerRowView({ row, query }: Readonly<{ row: CustomerRow; query: ListQuery }>) {
  return (
    <tr>
      <th scope="row" data-label="Name">
        <div className="ib-name-cell">
          <a href={`/customers/${row.id}`}>{row.name}</a>
          {row.archived ? <span className="ib-badge ib-badge--neutral">Archived</span> : null}
          {row.latePayer ? <span className="ib-badge ib-badge--critical">Late payer</span> : null}
          {(row.tags ?? []).map((tag) => (
            <a key={tag} href={listHref({ ...query, tag })} className="ib-tag">
              {tag}
            </a>
          ))}
        </div>
      </th>
      <td data-label="Email">
        {row.billingEmail ? <a href={`mailto:${row.billingEmail}`}>{row.billingEmail}</a> : "No email"}
      </td>
      <td data-label="Outstanding" className="ib-num">
        {row.outstanding.map((total) => (
          <div key={total.currency}>{total.text}</div>
        ))}
      </td>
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
          <SortHeader query={query} sortKey="outstanding" label="Outstanding" numeric />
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
export function CustomerList({ rows, total, archivedCount, lateCount = 0, query, actions }: Readonly<CustomerListProps>) {
  const filters = <ListFilters query={query} total={total} lateCount={lateCount} archivedCount={archivedCount} />;
  if (total === 0) {
    return (
      <ListTable title="Customers" actions={actions}>
        <section className="ib-empty">
          <h2>No customers yet</h2>
          <p>Add a customer to start building invoices for them.</p>
          <p>
            <a href="/customers/new">Add your first customer</a>
          </p>
          {filters}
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
          {filters}
        </>
      }
    >
      {rows.length === 0 ? (
        <NoMatches query={query} />
      ) : (
        <>
          <ListSummary query={query} shown={rows.length} total={total} />
          <CustomerTable rows={rows} total={total} query={query} />
        </>
      )}
    </ListTable>
  );
}
