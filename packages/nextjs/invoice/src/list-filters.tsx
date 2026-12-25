import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { invoiceListHref, MAX_SEARCH_LENGTH, STATUS_FILTERS, type InvoiceListQuery } from "./list";
import { LIST_MESSAGES } from "./messages/list";
import { STATUS_MESSAGES } from "./messages/status";
import type { StatusFilter } from "./status";
import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";

/** One GET form, so submitting a new search or status carries the other along in the URL. */
export function FilterForm({ query, locale }: Readonly<{ query: InvoiceListQuery; locale: Required<Locale> }>) {
  const t = translator(LIST_MESSAGES, locale);
  const status = translator(STATUS_MESSAGES, locale);
  const options = [
    { value: "", label: t("allStatuses") },
    ...(Object.keys(STATUS_FILTERS) as StatusFilter[]).map((value) => ({ value, label: status(value) })),
  ];
  return (
    // Keyed by the selection: the controls are uncontrolled, so a client-side navigation must remount them.
    <form key={invoiceListHref(query)} action="/invoices" method="get" role="search" className="ib-search">
      <GlassInput
        id="q"
        aria-label={t("searchLabel")}
        name="q"
        type="search"
        defaultValue={query.q}
        maxLength={MAX_SEARCH_LENGTH}
        placeholder={t("searchPlaceholder")}
        autoComplete="off"
      />
      <GlassSelect label={t("status")} name="status" options={options} defaultValue={query.status ?? ""} />
      <GlassButton type="submit" variant="glass">{t("search")}</GlassButton>
    </form>
  );
}

/** Says how much of the list is shown and why, with one link back to the full list. */
export function FilterSummary({ query, shown, total, locale }: Readonly<{ query: InvoiceListQuery; shown: number; total: number; locale: Required<Locale> }>) {
  const t = translator(LIST_MESSAGES, locale);
  const status = translator(STATUS_MESSAGES, locale);
  return (
    <p className="ib-list-summary">
      {t("showing", { shown, total })}
      {query.status ? ` · ${status(query.status)}` : ""}
      {query.q ? ` · ${t("searched", { query: query.q })}` : ""} <a href={invoiceListHref({ q: "" })}>{t("clear")}</a>
    </p>
  );
}
