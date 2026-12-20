"use client";

import { LiquiGlass, type LiquiGlassProps } from "@liqui-design/glass";

/**
 * `clear` refracts the backdrop through a thin, low-blur lens (nav, menus, toggle, nav items).
 * `dense` is the frosted content panel with no refraction (22px radius, 30px blur).
 */
export type GlassTone = "clear" | "dense";

export type GlassSurfaceProps = LiquiGlassProps & {
  /** Material per surface. Defaults to `dense`; explicit LiquiGlass props still win. */
  tone?: GlassTone;
};

const TONES: Record<GlassTone, LiquiGlassProps> = {
  clear: { material: "auto", blur: 3, radius: 16 },
  dense: { material: "frost", blur: 30, radius: 22 },
};

/** Liquid glass surface from liqui-design with a per-surface clear or dense material. */
export function GlassSurface({ tone = "dense", ...props }: Readonly<GlassSurfaceProps>) {
  return <LiquiGlass {...TONES[tone]} {...props} />;
}
