# Theming — colour tokens, provider, multipliers

Source: <https://liqui.design/docs/handbook/theming>

Two axes:

- **Colour is CSS** — 14 `--lq-*` custom properties.
- **Optics are JavaScript props** (`refraction`, `bezel`, `radius`, `profile`, …), fed to a canvas-generated displacement map and an SVG filter. **They cannot be CSS variables.**

---

## The 14 colour tokens

| Token | Role |
|-------|------|
| `--lq-text` | content on glass |
| `--lq-text-dim` | labels, placeholders, secondary text |
| `--lq-tint` | the glass itself — light end of the tint gradient |
| `--lq-tint-deep` | dark end of that gradient |
| `--lq-rim-hi` | bright catch-light on the top edge |
| `--lq-rim-lo` | dimmer counter-light on the bottom edge |
| `--lq-shadow` | depth under an `elevated` surface (two layers) |
| `--lq-highlight` | hover wash on interactive surfaces |
| `--lq-control` | resting fill of a flat control (checkbox, radio, toggle) — not glass |
| `--lq-control-rim` | that control's hairline edge (dark on light theme, light on dark) |
| `--lq-accent` | prominent buttons, focus rings, checked state, selection |
| `--lq-danger` | destructive fills |
| `--lq-danger-text` | red dark enough to read as text on light glass |
| `--lq-scrim` | wash behind a modal surface |

Other `--lq-*` variables (`--lq-tail-rim`, `--lq-radius`, …) are **per-component plumbing** — setting them globally does nothing useful.

---

## Setup paths

**shadcn CLI:** all 14 are in `globals.css` under `:root` and `.dark`. Edit them there.

**Stylesheet import:** import the tokens, then override *after* the import.

```css
@import '@liqui-design/glass/tokens.css';

:root {
  --lq-accent: #8b5cf6;
  --lq-tint: rgba(250, 246, 255, 0.4);
}

[data-theme='dark'], .dark {
  --lq-accent: #b794ff;
  --lq-tint: rgba(32, 22, 56, 0.58);
}
```

**Dark mode is keyed on both** `[data-theme='dark']` (liqui's convention) **and** `.dark` (what next-themes writes). Write overrides under both, or they apply to only one setup.

Override blocks have the **same specificity as `:root`**, so a later block wins — a `:root` override written after the import also beats the stylesheet's dark block. **Always write the pair**, and check both modes.

---

## Provider API

```tsx
import { LiquiThemeProvider, prismGlassTheme } from '@liqui-design/glass';
```

`LiquiThemeProvider` takes a `theme` with:

- `glass` — optics, e.g. `frost: 0.2`, `dispersion: 0.35`, `refractionScale: 1.25`, `bezelScale: 1.3` (30% wider bezel on every surface).
- `light` / `dark` — the same 14 colour tokens, written into a `<style>` at `:root`.

Intended for **runtime-changing** themes; build-time themes belong in the stylesheet. An untouched theme is a **no-op** — the provider emits no `<style>` until a token differs.

---

## Absolute dials vs multipliers

**Absolute** (the theme supplies a default; a component that sets its own keeps it): `material`, `profile`, `finish`, `frost`, `specular`, `dispersion`, `saturation`, and the lighting dials.

**Multipliers** (every component sets its own value; the theme scales it): `radiusScale`, `refractionScale`, `bezelScale`, `blurScale`. An untouched theme has every multiplier at **1**. Multipliers **cannot be overridden by props**.

Per-component values (radius / refraction / bezel):

| Component | radius | refraction | bezel |
|-----------|--------|------------|-------|
| Scroll-area thumb | 6 | 16 | 4 |
| Button | 12 | 45 | 11 |
| Popover | 18 | 120 | 24 |
| Drawer | 26 | 150 | 34 |

---

## Finish and lighting

Needs `@liqui-design/glass` **0.6 or later**, plus component sources that read them (Switch, Slider, Tab Bar).

- `finish: 'classic'` — the shipped look: lit along top and bottom edges, frosted.
- `finish: 'prism'` — one key light from above unless `lightAngle` moves it, dark rim on edges facing away, hairline outline, brightened lightly tinted interior.

Five lighting dials — `lightAngle`, `edgeShade`, `hairline`, `brightness`, `tintFloor` — follow the finish until the theme or a surface sets them.

`prismGlassTheme` is the prism tuning: narrower bezel, gentler bend, heavier base blur under lighter frost, colour fringe at the edge (`dispersion: 0.35`, about **three times** the filter work). Spread it and override to taste, e.g. `dispersion: 0.1`.

---

## Precedence

Explicit prop > theme > liqui default. `<LiquiGlass frost={0.9} />` always gets 0.9; a bare `<LiquiGlass />` gets the theme's frost, else **0.54**.

---

## Theme editor

Opened from "Theme" in the site header (docked beside the page), or full-page at `/theme`. Stored in `localStorage`, not sent anywhere; **Export → Copy share link** encodes it in the URL. Export output and the stored value are **diffs against the shipped theme**, so later liqui default changes still reach untouched values. The editor edits one token set at a time — check both modes.

---

## Caveats

- Safari and Firefox refract **only inside a `LiquiBackdrop`**. Elsewhere the lens is gone and tint alone carries legibility — a theme tuned at `frost: 0.06` may be unreadable there.
- Prism needs a **busy backdrop**; over flat colour or a soft gradient it reads as thin glass.
- `--lq-danger-text` must pass as body text — check contrast first.
- `finish` and the lighting dials need glass **0.6+**.
