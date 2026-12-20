# Glass — the material and its dials

Source: <https://liqui.design/docs/handbook/glass>

```tsx
import { LiquiBackdrop, LiquiGlass } from '@liqui-design/glass';
```

A liqui surface is a `LiquiGlass` layer with the component's content on top.

---

## Anatomy — five layers, bottom to top

| # | Layer | What it does |
|---|-------|--------------|
| 1 | **Backdrop A** | `blur()` plus `saturate()`, set once after first paint |
| 2 | **Backdrop B** | displacement only — `backdrop-filter: url(#…)`, sampling A's output |
| 3 | **Tint** | gradient carrying legibility, scaled by `frost` |
| 4 | **Specular** | canvas-rendered rim light |
| 5 | **Content** | children, above all layers |

Blur and displacement are **separate layers deliberately**: Chromium treats a combined `url() blur() saturate()` chain as inert until the `feImage` map decodes. The split keeps the surface frosted from frame one.

---

## Props (the dials)

| Prop | Range / values | Meaning | Default |
|------|----------------|---------|---------|
| `frost` | 0–1 | Material density. 0 ≈ Apple's "clear" (needs a busy backdrop and its own dimming); 1 ≈ "regular" (adaptive frost, safe anywhere). | **0.54** |
| `refraction` | px | `feDisplacementMap` scale — how hard the rim bends. | — |
| `bezel` | px | Width of the refracting rim. Menus ≈ 28, buttons ≈ 11. | — |
| `blur` | px | Base blur. `frost` adds up to **14px** on top. | — |
| `dispersion` | 0+ | Chromatic aberration. **≈3× the filter work** — leave at 0 unless it is a hero surface. | 0 |
| `specular` | 0–1 | Rim-light opacity. | — |
| `radius` | px | Corner radius; also drives the displacement-map shape. | — |
| `corner` | `squircle` \| `round` | `squircle` is the continuous corner, drawn 1.4× where `corner-shape` renders. `round` is a plain circular arc at exactly `radius` — map and lighting included. Capsules and discs are round either way. | `squircle` |
| `material` | `auto` \| `frost` \| `clear` | `auto` refracts where the browser can, copies a `LiquiBackdrop` where it cannot, frosts elsewhere. | `auto` |
| `finish` | `classic` \| `prism` | `classic` lights top and bottom edges and frosts the pane. `prism` is one key light, dark far rim, hairline round outline, brightened lightly tinted interior. | `classic` |
| `lightAngle` | degrees, clockwise from above | Unset follows the finish: 0 for classic, 1 for prism. | per finish |
| `edgeShade` | 0–1 | Shade on edges facing away from the light. | per finish |
| `hairline` | 0–1 | Outline opacity. | per finish |
| `brightness` | 0–1 | Brightness through the glass. | per finish |
| `tintFloor` | 0–1 | Tint left at `frost: 0`. | per finish |

Components set `radius`, `refraction` and `bezel` scaled to their own size. To move all of them or change colours, use the theme.

`finish` and the five lighting dials need `@liqui-design/glass` **0.6 or later** (and component sources that read them). Prism wants a narrow bezel, soft bend and colour fringe — `prismGlassTheme` is that tuning. **Prism needs a busy backdrop**; over flat colour or a soft gradient it reads as thin glass.

---

## Corners

All liqui corners are continuous (squircle). `radius` is the round-corner size; where `corner-shape: squircle` renders (**Chromium 139+**) the kernel raises it **1.4×** and draws the map and lighting on that curve. A capsule or disc keeps a true semicircle. `corner="round"` opts out.

A glass surface publishes `--lq-radius` (radius) and `--lq-corner` (shape) for its children.

**Nesting** — items inside a surface:

```tsx
<div className="p-1.5 lq-nest [--lq-inset:6px] [--lq-item-h:24px]">
  <div className="lq-corner rounded-[var(--lq-item-radius)]" />
</div>
```

Item radius = surface radius − inset. If that reaches half the item height or more, the item is a capsule; `lq-nest` gives half-height on round corners. Theme `radiusScale` reaches items through the surface.

**Own-radius elements** (solid button, checkbox, chip) use `lq-squircle` with `--lq-r` (radius as written) and `--lq-h` (height):

```tsx
<span className="lq-squircle [--lq-r:5px] [--lq-h:16px]" />
```

It gets 1.4× where squircle renders, times theme `radiusScale`, and becomes a capsule at half height. Circles and pills use `rounded-full`.

Safari and Firefox do not draw `corner-shape`: corners are round at the written radius.

---

## Safari and Firefox

Chromium draws `backdrop-filter: url(#svg)`. **Safari drops the whole value** when it references an SVG filter; **Firefox ignores it** (WebKit bug 245510, implementation in review). Both can apply the SVG filter to an element's **own content**, so a surface can refract a *copy* of a known backdrop.

`LiquiBackdrop` is a positioned box that paints its `backdrop` prop behind its children. Each `LiquiGlass` inside copies that backdrop when the page cannot refract, offset by its position in the box.

```tsx
<LiquiBackdrop backdrop={<img src="/wallpaper.jpg" className="absolute inset-0 size-full object-cover" />}>
  <LiquiGlass radius={20}>...</LiquiGlass>
</LiquiBackdrop>
```

- Surfaces **nested in another surface** (what is behind a button on a panel *is* the panel) and surfaces **portalled out of the box** (a popup) stay on frost; both keep the rim.
- For content inside the box that moves by `transform` (drag), pass a `revision` prop that changes with it — no observer sees transforms.

### Rendering tiers (chosen on mount by feature detection; nothing to configure)

| Tier | What it draws | Chromium | Safari / Firefox |
|------|---------------|----------|------------------|
| Backdrop refraction | page behind, displaced | every surface | none |
| Copy refraction | copy of a known backdrop, displaced | none | inside `LiquiBackdrop` |
| Frost | blur, tint, baked rim | `material="frost"` | everywhere else |
| Clear | tint and rim, no backdrop filter | `material="clear"` | `material="clear"` |

The **baked rim** (highlight, edge line, hairline) is a pair of images, not a filter — same on every tier except clear, in every browser.

### Capability table

| Capability | Chromium | Safari | Firefox |
|---|---|---|---|
| Refraction over any content | yes | no | no |
| Refraction over a known backdrop | yes | yes (inside `LiquiBackdrop`) | yes (inside `LiquiBackdrop`) |
| Chromatic dispersion | yes | yes (inside `LiquiBackdrop`) | yes (inside `LiquiBackdrop`) |
| Baked rim lighting | yes | yes | yes |
| Frosted fallback | yes | yes | yes |
| Continuous corners | yes (139+, `corner-shape: squircle`) | no (round at declared radius) | no (round at declared radius) |

Chromium here means Chrome, Edge, Arc, Opera and other Blink browsers.

---

## Performance budget

- Displacement maps are cached **module-wide**, keyed on size plus optics — ten same-size buttons share one map (a 48-entry LRU, so a reopen is a lookup rather than a canvas render).
- Filters are hoisted into one persistent hidden `<svg>` registry, so remounted surfaces refract on the first frame.
- Generation is **half-resolution above roughly 180×180**.
- `dispersion > 0` **triples** filter work.
- Many large `backdrop-filter` surfaces cost frames: prefer **one large surface over a dozen small ones**.

---

## Reduced transparency

```css
@media (prefers-reduced-transparency: reduce) {
  .liqui-glass {
    --lq-tint: var(--fd-background);
    --lq-tint-deep: var(--fd-background);
  }
}
```

---

## Caveats

- **Never** measure a surface with `getBoundingClientRect` — a mid-animation rect (popups open under `scale()`) bakes a permanently undersized map. Use `ResizeObserver` `contentRect` and `offsetWidth`.
- **Never** build the displacement map as an SVG data URI — Chromium rasterizes `feImage` SVG sources with CSS features disabled (`mix-blend-mode`, modern `hsl()` silently do nothing). Generate on a canvas.
- Look at the UI **in Safari**: a design tuned to `frost: 0` can be unreadable on a surface with no backdrop to copy.
