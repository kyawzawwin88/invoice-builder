import { GlassSurface } from "./glass-surface";

/**
 * Decorative liquid glass separator. `@liqui-design/glass` ships no Separator, so it is a thin
 * `LiquiGlass` rule. It carries no meaning for assistive tech, so it is hidden from it.
 */
export function GlassSeparator() {
  return (
    <GlassSurface
      tone="clear"
      className="ib-glass-separator"
      radius={1}
      refraction={45}
      bezel={1}
      aria-hidden="true"
      data-testid="glass-separator"
    />
  );
}
