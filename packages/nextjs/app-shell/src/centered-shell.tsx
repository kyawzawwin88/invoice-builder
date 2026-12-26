import type { ReactNode } from "react";
import { GlassSurface } from "./glass-surface";
import { LanguageToggle } from "./language-toggle";
import { SkipLink } from "./skip-link";
import { THEME_SCRIPT } from "./theme";

/** A page with one centered glass panel and no navigation, brand, or theme toggle (sign-in and registration). It ends with the language choice. `wide` makes room for a table, as the client portal needs. */
export function CenteredShell({ children, wide }: Readonly<{ children: ReactNode; wide?: boolean }>) {
  const panel = wide ? "ib-content ib-centered-panel ib-centered-panel--wide" : "ib-content ib-centered-panel";
  return (
    <div className="ib-shell">
      <script
        // False positive: THEME_SCRIPT is a constant with no request or user data.
        // Removing the prop in code would change the payload of every page.
        // bearer:disable javascript_react_dangerously_set_inner_html
        dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
      />
      <SkipLink />
      <main id="main" className="ib-main ib-centered-main">
        <GlassSurface className={panel} contentClassName="ib-content-inner">
          {children}
          <div className="ib-centered-language">
            <LanguageToggle />
          </div>
        </GlassSurface>
      </main>
    </div>
  );
}
