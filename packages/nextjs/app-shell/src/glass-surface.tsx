"use client";

import { LiquiGlass, type LiquiGlassProps } from "@liqui-design/glass";

/** Liquid glass surface from liqui-design. Frosted tier keeps text contrast and avoids SVG filters. */
export function GlassSurface(props: Readonly<LiquiGlassProps>) {
  return <LiquiGlass material="frost" radius={16} {...props} />;
}
