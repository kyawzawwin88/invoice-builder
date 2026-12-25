import { GlassSurface } from "./glass-surface";
import type { ReactNode } from "react";
import { AppSwitcher } from "./app-switcher";
import { Breadcrumbs } from "./breadcrumbs";
import { GlassButton } from "./glass-button";
import { LanguageToggle } from "./language-toggle";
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
            <GlassButton block href={app.url} current={app.id === appId}>
              {app.name}
            </GlassButton>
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
      <script
        // False positive: THEME_SCRIPT is a constant with no request or user data.
        // Removing the prop in code would change the payload of every page.
        // bearer:disable javascript_react_dangerously_set_inner_html
        dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
      />
      <a className="ib-skip-link" href="#main">
        Skip to main content
      </a>
      <div className="ib-body">
        <aside className="ib-nav" aria-label="Invoice Builder">
          <GlassSurface className="ib-nav-glass" contentClassName="ib-nav-inner">
            <div className="ib-nav-top">
              <div className="ib-brand-section">
                <h2 className="ib-brand">Invoice Builder</h2>
              </div>
              <AppNavigation appId={appId} selectApp={selectApp} hideAppNav={hideAppNav} />
            </div>
            {sideNav ?? (
              <div className="ib-nav-bottom">
                <LanguageToggle />
                <ThemeToggle />
              </div>
            )}
          </GlassSurface>
        </aside>
        <main id="main" className="ib-main">
          <GlassSurface className="ib-content" contentClassName="ib-content-inner">
            {sideNav ? <Breadcrumbs /> : null}
            {children}
          </GlassSurface>
        </main>
      </div>
    </div>
  );
}
