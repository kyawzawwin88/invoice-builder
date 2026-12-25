"use client";

import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { clearFilters, isFiltered, listHref, type ListQuery } from "./list";
import { FILTER_TEXT } from "./messages/list";

/** The search box; the sort and any active filter travel with it, so a search narrows the current view. */
export function SearchForm({ query }: Readonly<{ query: ListQuery }>) {
  const t = useMessages(FILTER_TEXT);
  return (
    <form action="/customers" method="get" role="search" className="ib-search">
      <GlassInput
        id="q"
        aria-label={t("searchLabel")}
        name="q"
        type="search"
        defaultValue={query.q}
        placeholder={t("searchPlaceholder")}
        autoComplete="off"
      />
      <input type="hidden" name="sort" value={query.sort} />
      <input type="hidden" name="dir" value={query.dir} />
      {query.archived ? <input type="hidden" name="archived" value="1" /> : null}
      {query.late ? <input type="hidden" name="late" value="1" /> : null}
      {query.tag ? <input type="hidden" name="tag" value={query.tag} /> : null}
      <GlassButton type="submit" variant="glass">{t("search")}</GlassButton>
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
  const t = useMessages(FILTER_TEXT);
  const showLate = lateCount > 0 || query.late;
  return (
    <div className="ib-list-filters">
      {showLate ? (
        <nav aria-label={t("filterLabel")} className="ib-list-filters">
          <GlassButton href={listHref({ ...query, late: false })} current={!query.late}>
            {t("all", { total })}
          </GlassButton>
          <GlassButton href={listHref({ ...query, late: true })} current={query.late}>
            {t("latePayers", { count: lateCount })}
          </GlassButton>
        </nav>
      ) : null}
      {archivedCount > 0 || query.archived ? (
        <GlassButton href={listHref({ ...query, archived: !query.archived })}>
          {t(query.archived ? "hideArchived" : "showArchived")}
        </GlassButton>
      ) : null}
    </div>
  );
}

/** Says how much of the list is shown and why, with one link back to the full list. */
export function ListSummary({ query, shown, total }: Readonly<{ query: ListQuery; shown: number; total: number }>) {
  const t = useMessages(FILTER_TEXT);
  if (!isFiltered(query)) {
    return null;
  }
  return (
    <p className="ib-list-summary">
      {t("showing", { shown, total })}
      {query.late ? t("late") : ""}
      {query.tag ? t("tag", { tag: query.tag }) : ""}
      {query.q ? t("query", { query: query.q }) : ""} <a href={listHref(clearFilters(query))}>{t("clear")}</a>
    </p>
  );
}
