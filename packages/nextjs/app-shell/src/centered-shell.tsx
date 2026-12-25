import type { ReactNode } from "react";
import { GlassSurface } from "./glass-surface";
import { THEME_SCRIPT } from "./theme";

/** A page with one centered glass panel and no navigation, brand, or theme toggle (sign-in and registration). */
export function CenteredShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="ib-shell">
      {/* React emits script text unescaped, so the constant runs as written before first paint. */}
      <script>{THEME_SCRIPT}</script>
      <a className="ib-skip-link" href="#main">
        Skip to main content
      </a>
      <main id="main" className="ib-main ib-centered-main">
        <GlassSurface className="ib-content ib-centered-panel" contentClassName="ib-content-inner">
          {children}
        </GlassSurface>
      </main>
    </div>
  );
}
