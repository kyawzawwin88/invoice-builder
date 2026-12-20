## Why

Issue #108 (https://github.com/kyawzawwin88/invoice-builder/issues/108) asks for the left nav theme choice to use a liquid glass Toggle Group without the "Theme" label, with a liquid glass separator between the heading and the toggle. Today it is a plain radio `fieldset` with a visible "Theme" legend.

## What Changes

- Render System / Light / Dark as a liquid glass Toggle Group in `ThemeToggle`. `@liqui-design/glass` 0.8.0 exports no Toggle Group, so it is a `LiquiGlass` surface around native radios.
- Remove the visible "Theme" legend. The group keeps `aria-label="Theme"`.
- Add a decorative `GlassSeparator` between the brand and app selection block and the toggle, rendered by `AppShell` so all six apps get it.
- Theme logic (`theme.ts`, cookie, pre-paint script, system following) is unchanged. Update `DESIGN.md`.

## Capabilities

### New Capabilities

- `app-shell-theme-toggle`: the theme control and its separator in the shared left nav.

## Impact

- `packages/nextjs/app-shell/src` (`theme-toggle.tsx`, `glass-separator.tsx`, `app-shell.tsx`, `styles.css`, tests); `DESIGN.md`. No app-specific code.
