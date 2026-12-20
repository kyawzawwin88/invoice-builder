"use client";

import { usePathname } from "next/navigation";
import { buildBreadcrumbs } from "./breadcrumb-trail";
import { GlassToolbar } from "./glass-toolbar";

/** Breadcrumb trail for the current route: ancestors link, the last crumb is the current page. */
export function Breadcrumbs() {
  const pathname = usePathname();
  if (!pathname) return null;
  const crumbs = buildBreadcrumbs(pathname);
  const last = crumbs.length - 1;
  return (
    <GlassToolbar>
      <nav className="ib-breadcrumbs" aria-label="Breadcrumb">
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
    </GlassToolbar>
  );
}
