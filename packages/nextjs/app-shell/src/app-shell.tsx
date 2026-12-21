import type { ReactNode } from "react";
import { AppSwitcher } from "./app-switcher";
import { Breadcrumbs } from "./breadcrumbs";
import { GlassSurface } from "./glass-surface";
import { APP_LIST, type AppId } from "./catalog";
import { THEME_SCRIPT } from "./theme";
import { ThemeToggle } from "./theme-toggle";

export interface AppShellProps {
  appId: AppId;
  /** Left navigation, passed by authenticated pages only. */
  sideNav?: ReactNode;
  /** Server action receiving `appId`; authenticated pages pass it to get the header dropdown. */
  selectApp?: (formData: FormData) => Promise<void>;
  /** Omit all header app navigation (the app selection page offers the choice itself). */
  hideAppNav?: boolean;
  children: ReactNode;
}

function AppNavigation({
  appId,
  selectApp,
  hideAppNav,
}: Readonly<Pick<AppShellProps, "appId" | "selectApp" | "hideAppNav">>) {
  if (hideAppNav) return null;
  if (selectApp) return <AppSwitcher appId={appId} action={selectApp} />;
  return (
    <nav aria-label="Invoice Builder apps">
      <ul className="ib-nav-list">
        {APP_LIST.map((app) => (
          <li key={app.id}>
            <a
              className="ib-nav-link"
              href={app.url}
              aria-current={app.id === appId ? "page" : undefined}
            >
              {app.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell({
  appId,
  sideNav,
  selectApp,
  hideAppNav,
  children,
}: Readonly<AppShellProps>) {
  return (
    <div className="ib-shell">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <a className="ib-skip-link" href="#main">
        Skip to main content
      </a>
      <div className="ib-body">
        <aside className="ib-nav" aria-label="Invoice Builder">
          <GlassSurface tone="clear" radius={32} className="ib-nav-glass" contentClassName="ib-nav-inner">
            <div className="ib-nav-top">
              <div className="ib-brand-section">
                <h2 className="ib-brand">Invoice Builder</h2>
              </div>
              <AppNavigation appId={appId} selectApp={selectApp} hideAppNav={hideAppNav} />
            </div>
            {sideNav ?? (
              <div className="ib-nav-bottom">
                <ThemeToggle />
              </div>
            )}
          </GlassSurface>
        </aside>
        <main id="main" className="ib-main">
          <div className="ib-content">
            {sideNav ? <Breadcrumbs /> : null}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
