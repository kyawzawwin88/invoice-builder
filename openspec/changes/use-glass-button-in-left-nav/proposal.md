## Why

Issue #100 (https://github.com/kyawzawwin88/invoice-builder/issues/100) asks for the left nav items to use the liquid glass Button. Today Customer, Invoice and Logout are plain text links styled by `.ib-sidenav-link`.

## What Changes

- Add a shared `GlassButton` to `@invoice-builder/nextjs-app-shell`: a `LiquiGlass` surface (Button optics) around a real `<a>` or `<button>`. `@liqui-design/glass` 0.8.0 exports no Button, and `LiquiGlass` renders a `div`, so the link and button stay native inside it.
- `SideNav` renders Customer, Invoice and Logout as `GlassButton`. Targets, `aria-label="Workspace"`, `aria-current="page"` and the `signOut` form are unchanged.
- Replace `.ib-sidenav-link` styles with `--lq-*` token styles. Update `DESIGN.md`.

## Capabilities

### New Capabilities

- `app-shell-nav-buttons`: the control styling of the shared left nav items.

## Impact

- `packages/nextjs/app-shell/src` (`glass-button.tsx`, `side-nav.tsx`, `styles.css`, tests); `DESIGN.md`. The theme toggle and app switcher are unchanged. No app-specific code.
