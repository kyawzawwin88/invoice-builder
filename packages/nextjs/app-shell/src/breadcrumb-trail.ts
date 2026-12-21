export interface Crumb {
  label: string;
  /** Absent for a step that has no page of its own. */
  href?: string;
}

const ROOT = { label: "Dashboard", href: "/dashboard" };

/** Static route-segment labels; any other segment is a dynamic id and reads "Details". */
const LABELS: Readonly<Record<string, string>> = {
  customers: "Customers",
  invoices: "Invoice",
  new: "New",
  import: "Import",
  sync: "Sync",
  edit: "Edit",
};

/** Routes with no page of their own: they show without a link, and their id steps are left out. */
const PAGELESS_PATHS: ReadonlySet<string> = new Set(["/invoices"]);

/** Builds the trail for a pathname: the Dashboard root, then one crumb per route segment. */
export function buildBreadcrumbs(pathname: string): Crumb[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [ROOT];
  let parent = "";
  for (const segment of segments) {
    const path = `${parent}/${segment}`;
    const label = LABELS[segment];
    const isIdStep = !label && PAGELESS_PATHS.has(parent);
    parent = path;
    if (isIdStep || path === ROOT.href) continue;
    crumbs.push(PAGELESS_PATHS.has(path) ? { label } : { label: label ?? "Details", href: path });
  }
  return crumbs;
}
