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

/**
 * One soft light from the top left for every surface. The library's own default shades the side
 * edges at 0.8, which draws near-black brackets on small controls, so the shade stays faint here
 * and an even hairline carries the outline.
 */
const LIGHTING = { lightAngle: -30, edgeShade: 0.1, hairline: 0.2 } satisfies LiquiGlassProps;

const TONES: Record<GlassTone, LiquiGlassProps> = {
  clear: { material: "auto", blur: 3, radius: 16 },
  dense: { material: "frost", blur: 30, radius: 22 },
};

/** Liquid glass surface from liqui-design with a per-surface clear or dense material. */
export function GlassSurface({ tone = "dense", ...props }: Readonly<GlassSurfaceProps>) {
  return <LiquiGlass {...LIGHTING} {...TONES[tone]} {...props} />;
}
