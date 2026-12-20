## Why

GitHub issue #78 (https://github.com/kyawzawwin88/invoice-builder/issues/78): the shell shows a top header band with the left nav under it. An admin-panel layout is wanted: the nav is a full-height left column, the header navigation lives at the top of that nav, and main fills the rest.

## What Changes

- `AppShell` no longer renders a `<header>`. The brand and app navigation (app switcher, or app links, or nothing when `hideAppNav`) render in a top section of a left nav column; the `sideNav` slot (Customer, Invoice, Logout) renders below it in the same column.
- The nav column is sticky at the top of the viewport, `100vh`/`100dvh` tall, and scrolls on its own if its content is taller. Main does not render under it.
- Main fills the remaining width and at least the full viewport height. The shell no longer caps `main` at 960px.
- A 1px `--ib-control-border` edge (`--lq-rim-hi`, about 3:1 against the canvas) separates nav and main.
- `--lq-*` tokens and the frosted glass surface from `revamp-liquid-glass-ui` are kept.
- Unchanged: routes, data access, app switching, sign-in/out, landmarks (`main`, `nav` names), skip link, focus rings.

## Assumptions

- Small screens: below 768px (the md breakpoint) the nav stacks above main as a static, full-width, auto-height block with a bottom edge instead of the right edge. This replaces the 640px stacking breakpoint from `add-app-navigation`.
- The nav column also renders on pages without a side nav (sign-in, register, app selection), so the brand and app navigation stay reachable; only the Workspace items are absent there (as `add-app-navigation` requires).
- Relation to earlier changes: `fix-main-content-width` kept a centered 960px cap on pages without side nav. That cap is removed here by requirement 4 (no max-width cap from the shell). Forms keep their own 560px cap and the app chooser its 960px cap. Nothing else in `add-app-navigation` or `revamp-liquid-glass-ui` changes.
- Table styling (issue #82) is out of scope.

## Impact

- Capability: `app-shell` (ADDED requirements). Affected code: `packages/nextjs/app-shell/src/app-shell.tsx`, `styles.css` and their tests, one assertion in `packages/nextjs/auth/src/pages.test.tsx`, and `DESIGN.md`.
