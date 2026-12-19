import type { ReactNode } from "react";
import { APP_LIST, type AppId } from "./catalog";

export interface AppShellProps {
  appId: AppId;
  children: ReactNode;
}

export function AppShell({ appId, children }: Readonly<AppShellProps>) {
  return (
    <div className="ib-shell">
      <a className="ib-skip-link" href="#main">
        Skip to main content
      </a>
      <header className="ib-header">
        <span className="ib-brand">Invoice Builder</span>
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
      </header>
      <main id="main" className="ib-main">
        {children}
      </main>
    </div>
  );
}
