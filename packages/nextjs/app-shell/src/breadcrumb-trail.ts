export interface Crumb {
  label: string;
  href: string;
}

const ROOT: Crumb = { label: "Dashboard", href: "/dashboard" };

/** Static route-segment labels; any other segment is a dynamic id and reads "Details". */
const LABELS: Readonly<Record<string, string>> = {
  customers: "Customers",
  invoices: "Invoices",
  new: "New",
  import: "Import",
  sync: "Sync",
  edit: "Edit",
};

/** Ancestors without a page of their own link to the nearest real page. */
const HREF_OVERRIDES: Readonly<Record<string, string>> = { "/invoices": "/invoices/new" };

/** Invoice ids have no detail page, so the id step is left out of the trail. */
const IDS_WITHOUT_PAGE: ReadonlySet<string> = new Set(["invoices"]);

/** Builds the trail for a pathname: the Dashboard root, then one crumb per route segment. */
export function buildBreadcrumbs(pathname: string): Crumb[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [ROOT];
  let path = "";
  segments.forEach((segment, index) => {
    path += `/${segment}`;
    const label = LABELS[segment];
    if (!label && IDS_WITHOUT_PAGE.has(segments[index - 1] ?? "")) return;
    if (path === ROOT.href) return;
    crumbs.push({ label: label ?? "Details", href: HREF_OVERRIDES[path] ?? path });
  });
  return crumbs;
}
