## Why

Issue #92 (https://github.com/kyawzawwin88/invoice-builder/issues/92) asks for a fully white left nav in light mode. Today the nav uses a translucent glass fill, so the canvas tints it grey.

## What Changes

- Add a `--ib-nav-surface` token to the shared app shell: `#ffffff` in light, the existing glass surface in dark.
- Paint the nav column, its glass wrapper and its inner content with that token, so the nav is opaque white at full height, including the stacked layout below 768 px.
- Document the rule in `DESIGN.md`.

## Capabilities

### New Capabilities

- `app-shell-nav-surface`: the background surface of the shared left nav in each theme.

## Impact

- `packages/nextjs/app-shell/src/styles.css` and `styles.test.ts`; `DESIGN.md`. No app-specific overrides.
