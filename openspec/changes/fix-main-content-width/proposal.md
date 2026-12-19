## Why

GitHub issue #51 (https://github.com/kyawzawwin88/invoice-builder/issues/51): after the left nav was added, the main content area is narrow. `.ib-main` has `max-width: 960px; margin: 0 auto`. Inside the `.ib-body--with-nav` grid (`220px minmax(0, 1fr)`), the auto inline margins stop the grid item from stretching, so main shrinks to its content width.

## What Changes

- Add `.ib-body--with-nav > .ib-main { max-width: none; margin: 0; }` to the shared app-shell stylesheet. Main keeps its padding and fills the second grid track; at 640px and below the nav stacks and main spans the full width.
- Pages without side nav keep the centered 960px layout. DESIGN.md sets no main width, so it is unchanged.
- Add stylesheet regression tests. No markup or per-app CSS changes.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell/src/styles.css`, `styles.test.ts`.
