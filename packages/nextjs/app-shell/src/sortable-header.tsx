"use client";

import { useMessages } from "./i18n/client";
import { TABLE_MESSAGES } from "./messages/table";
export interface SortableHeaderProps {
  label: string;
  /** Where a click goes: the list sorted by this column. */
  href: string;
  /** Set on the sorted column only; the icon and `aria-sort` follow it. */
  direction?: "asc" | "desc";
  /** Right-aligns the header over a column of amounts. */
  numeric?: boolean;
}

/** A column header that links to its own sort and shows the direction icon at the end of the cell (DESIGN.md, list tables). */
export function SortableHeader({ label, href, direction, numeric }: Readonly<SortableHeaderProps>) {
  const t = useMessages(TABLE_MESSAGES);
  const ascending = direction === "asc";
  const ariaSort = ascending ? "ascending" : "descending";
  return (
    <th scope="col" className={numeric ? "ib-num" : undefined} aria-sort={direction ? ariaSort : undefined}>
      <a className="ib-th-sort" href={href}>
        <span>{label}</span>
        {direction ? (
          <>
            <span className="ib-th-sort__icon" aria-hidden="true">
              {ascending ? "↑" : "↓"}
            </span>
            <span className="ib-visually-hidden">{`, ${t(ariaSort)}`}</span>
          </>
        ) : null}
      </a>
    </th>
  );
}
