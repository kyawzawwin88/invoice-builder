import type { ReactNode } from "react";
import { GlassSurface } from "./glass-surface";

export interface GlassToolbarProps {
  /** Content shown on the toolbar surface, for example the breadcrumb trail. */
  children: ReactNode;
}

/**
 * Liquid glass Toolbar surface. `@liqui-design/glass` ships only the `LiquiGlass` primitive, so the
 * toolbar is that surface with the Toolbar optics (clear glass, refraction 45, bezel 11). It is a
 * plain container: the content brings its own semantics (a `nav`, a list of links, and so on).
 */
export function GlassToolbar({ children }: Readonly<GlassToolbarProps>) {
  return (
    <GlassSurface
      tone="clear"
      className="ib-glass-toolbar"
      contentClassName="ib-glass-toolbar__content"
      radius={10}
      refraction={45}
      bezel={11}
    >
      {children}
    </GlassSurface>
  );
}
