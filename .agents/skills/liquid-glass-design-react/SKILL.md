---
name: liquid-glass-design-react
description: >-
  Build liquid-glass UI in React with liqui (@liqui-design/glass): glass surface
  anatomy, the LiquiGlass optics props (frost, refraction, bezel, blur,
  dispersion, specular, radius, corner, material, finish, lighting), the 14
  --lq-* colour tokens, LiquiThemeProvider, continuous corners, browser
  degradation via LiquiBackdrop, performance budget, and the component set
  installed through the shadcn CLI. Use when implementing or reviewing
  liquid-glass / frosted-glass surfaces, Apple-style translucent UI, or any
  liqui component in a React + Tailwind v4 project.
metadata:
  version: "1.0.0"
  source: https://liqui.design/docs
---

# Liquid glass design in React (liqui)

**liqui** is a set of liquid-glass components built on **Base UI** primitives. Components arrive as **source code in your repo** through the **shadcn CLI**; only the refraction kernel, `@liqui-design/glass`, stays a dependency and is not meant to be edited.

Reference pages:

- [Glass — the material and its dials](references/glass.md)
- [Theming — colour tokens, provider, multipliers](references/theming.md)
- [Components — the installable set](references/components.md)

---

## Install

Adding one component is the whole setup. The first one also writes the glass design tokens into `globals.css` and installs `@liqui-design/glass`:

```bash
npx shadcn@latest add https://liqui.design/r/button.json
```

Adding several — register the namespace once in `components.json`:

```json
{
  "registries": {
    "@liqui-design": "https://liqui.design/r/{name}.json"
  }
}
```

```bash
npx shadcn@latest add @liqui-design/button @liqui-design/select
```

`@liqui-design/button` is a **registry item, not an npm package**: `npm i @liqui-design/button` will not work. The only npm package is `@liqui-design/glass`, installed by the CLI.

Theme alone, for building your own surfaces on `LiquiGlass`:

```bash
npx shadcn@latest add https://liqui.design/r/liqui.json
```

Already on shadcn/ui? liqui uses the same Base UI base (`shadcn init -b base`), so existing `components.json`, `cn()` and Tailwind token setup carry over.

**Requirements:** React 18 or 19, Tailwind CSS v4.

---

## Use it

```tsx
import { Button } from '@/components/ui/button';

export default function Page() {
  return (
    <main className="min-h-dvh bg-[url(/wallpaper.jpg)] bg-cover p-10">
      <Button variant="accent">Continue</Button>
    </main>
  );
}
```

**Note the background.** Glass refracts what is behind it, so a surface on a flat fill has nothing to show.

---

## Rules that decide the work

1. **Glass needs a non-flat backdrop** — photography, video, a gradient with real edges, scrolling content. On a flat solid colour, use `material="clear"` plus a tint instead of tuning frost.
2. **Glass is for surfaces you act *through*** (buttons, popovers, menus, toolbars, sheets, dialogs). **Solid fills are for value controls** (Checkbox, Radio group, Toggle, Switch) — they use `--lq-control` with a hairline at rest and `--lq-accent` when on. Button straddles both: default variant is glass, `accent` and `danger` are solid.
3. **Brand colour never needs frost tuning** — nothing using `--lq-accent` is backdrop-filtered.
4. **Two theming axes:** colour is CSS (`--lq-*` custom properties), optics are JavaScript props. Optics cannot be CSS variables — they feed a canvas-generated displacement map and an SVG filter.
5. **Precedence:** explicit prop > theme > liqui default. Multipliers (`radiusScale`, `refractionScale`, `bezelScale`, `blurScale`) cannot be overridden by props; they scale whatever value is in play.
6. **Check Safari.** Chromium refracts whatever is behind a surface; Safari and Firefox refract only inside a `LiquiBackdrop` and fall back to frosted blur elsewhere. A design tuned at `frost: 0` can be unreadable there.
7. **Honour `prefers-reduced-transparency`.** Ignoring it is an accessibility bug.

---

## Two hard "never"s

- **Never measure a surface with `getBoundingClientRect`.** Popups open under a `scale()` transition; a mid-animation rect bakes a permanently undersized displacement map. Use `ResizeObserver` `contentRect` and `offsetWidth` — layout sizes, immune to transforms.
- **Never build the displacement map as an SVG data URI.** Chromium rasterizes `feImage` SVG sources with CSS features disabled (`mix-blend-mode` and modern `hsl()` silently do nothing). Generate on a canvas.

---

## Relation to other skills

- **Atomic design / feature-based UI architecture** — where liqui components sit in the component hierarchy.
- **Accessibility engineering** — reduced transparency, contrast of `--lq-text` and `--lq-danger-text` on glass.
- **Performance optimization** — the `backdrop-filter` and displacement-map budget in [glass.md](references/glass.md).
