## Why

Issue #124 (https://github.com/kyawzawwin88/invoice-builder/issues/124) asks the shared app shell to look like real liquid glass in light and dark mode. `GlassSurface` always used the frosted material, so nothing refracted, and every surface used one blur and radius.

## What Changes

- `GlassSurface` takes a `tone`: `clear` (`material="auto"`, about 3 px blur, refracting) or `dense` (frost, 30 px blur, 22 px radius, no refraction; the default).
- Nav, theme toggle, selected nav item, app switcher menus and the separator use `clear`. The nav floats 16 px from the window edges with a 32 px radius.
- Tables, forms, list tables, metric cards and app tiles use the dense panel (`--ib-panel`, 22 px radius, 30 px blur).
- Primary buttons become accent pills with a light top edge (`--ib-primary-edge`).
- Theme tokens from the issue (text, muted text, clear tint, content panel, input fill, control border, accent, text on accent, canvas) live in the shared app-shell stylesheet. Apps must not redefine them.
- Add `@supports` fallbacks for browsers without `backdrop-filter`, and a `prefers-reduced-motion` rule.
- Update `DESIGN.md`. Step 1 of the issue (new washes and rosettes) is skipped: #118 is merged and its images stay the only backdrop.

## Capabilities

### New Capabilities

- `app-shell-glass-theme`: clear and dense glass materials, floating nav, accent pill buttons, theme tokens and accessibility fallbacks.

## Impact

- `packages/nextjs/app-shell/src` (glass surface, styles partials, style tests) and `DESIGN.md`. All six apps pick it up through the shared package. No route, behaviour or data-access change.
