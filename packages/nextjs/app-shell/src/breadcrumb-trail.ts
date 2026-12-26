import type { Translate } from "./i18n/translate";
import type { BREADCRUMB_MESSAGES } from "./messages/breadcrumbs";

export interface Crumb {
  label: string;
  href: string;
}

type Messages = (typeof BREADCRUMB_MESSAGES)["en"];

const ROOT_PATH = "/dashboard";

/** Static route segments; any other segment is a dynamic id and reads "Details". */
const SEGMENTS: Readonly<Record<string, keyof Messages>> = {
  customers: "customers",
  invoices: "invoices",
  new: "create",
  import: "imports",
  sync: "sync",
  edit: "edit",
  "payment-records": "paymentRecords",
};

/** Builds the trail for a pathname: the Dashboard root, then one crumb per route segment. */
export function buildBreadcrumbs(pathname: string, t: Translate<Messages>): Crumb[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [{ label: t("dashboard"), href: ROOT_PATH }];
  let parent = "";
  for (const segment of segments) {
    const path = `${parent}/${segment}`;
    parent = path;
    if (path !== ROOT_PATH) crumbs.push({ label: t(SEGMENTS[segment] ?? "details"), href: path });
  }
  return crumbs;
}
