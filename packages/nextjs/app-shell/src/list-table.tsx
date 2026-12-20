import { useId, type ReactNode } from "react";

export interface ListTableProps {
  title: string;
  /** Action links or buttons shown beside the title. */
  actions?: ReactNode;
  /** Search and filter controls shown above the data. */
  toolbar?: ReactNode;
  /** The data table, or an empty state. */
  children: ReactNode;
}

/** One bounded container for a list: title, actions, search or filter, and the data table (DESIGN.md, list tables). */
export function ListTable({ title, actions, toolbar, children }: Readonly<ListTableProps>) {
  const titleId = useId();
  return (
    <section className="ib-list-table" aria-labelledby={titleId}>
      <div className="ib-list-table__head">
        <h1 id={titleId}>{title}</h1>
        {actions ? <div className="ib-list-table__actions">{actions}</div> : null}
      </div>
      {toolbar ? <div className="ib-list-table__toolbar">{toolbar}</div> : null}
      <div className="ib-list-table__body">{children}</div>
    </section>
  );
}
