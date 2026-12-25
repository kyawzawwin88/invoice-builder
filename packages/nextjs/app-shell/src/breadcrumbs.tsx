"use client";

import { useMessages } from "./i18n/client";
import { BREADCRUMB_MESSAGES } from "./messages/breadcrumbs";
import { LiquiGlass } from "@liqui-design/glass";
import { usePathname } from "next/navigation";
import { buildBreadcrumbs } from "./breadcrumb-trail";
import { STRIP_GLASS } from "./liqui/toolbar";

/** Breadcrumb trail for the current route: ancestors link, the last crumb is the current page. */
export function Breadcrumbs() {
  const pathname = usePathname();
  const t = useMessages(BREADCRUMB_MESSAGES);
  if (!pathname) return null;
  const crumbs = buildBreadcrumbs(pathname, t);
  const last = crumbs.length - 1;
  return (
    <LiquiGlass {...STRIP_GLASS} className="mb-4 w-fit max-w-full" contentClassName="px-4 py-2">
      <nav className="ib-breadcrumbs" aria-label={t("label")}>
        <ol className="ib-breadcrumbs__list">
          {crumbs.map((crumb, index) => (
            <li key={crumb.href} className="ib-breadcrumbs__item">
              {index === last ? (
                <span aria-current="page">{crumb.label}</span>
              ) : (
                <a className="ib-breadcrumbs__link" href={crumb.href}>
                  {crumb.label}
                </a>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </LiquiGlass>
  );
}
