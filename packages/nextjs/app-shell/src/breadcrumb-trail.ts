export interface Crumb {
  label: string;
  href: string;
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
  "payment-records": "Payment records",
};

/** Builds the trail for a pathname: the Dashboard root, then one crumb per route segment. */
export function buildBreadcrumbs(pathname: string): Crumb[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [ROOT];
  let parent = "";
  for (const segment of segments) {
    const path = `${parent}/${segment}`;
    parent = path;
    if (path !== ROOT.href) crumbs.push({ label: LABELS[segment] ?? "Details", href: path });
  }
  return crumbs;
}
