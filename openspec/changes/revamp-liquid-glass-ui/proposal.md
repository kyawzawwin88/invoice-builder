## Why

GitHub issue #71 (https://github.com/kyawzawwin88/invoice-builder/issues/71): revamp the whole Invoice Builder UI with a liquid glass look, using the MIT-licensed React library liqui-design (https://github.com/leefanv/liqui-design, published as `@liqui-design/glass`, built on Base UI), and make DESIGN.md use the `--lq-*` tokens given in the issue.

## What Changes

- Add `@liqui-design/glass` once, to the shared Next.js UI or app-shell package. Apps consume liquid glass only through shared packages; no app imports another app and no shared code is copied into an app.
- Define the issue's `--lq-*` tokens verbatim in the shared stylesheet: `:root` values for the default theme and `[data-theme='dark'], .dark` values for dark theme.
- Restyle the shared app shell (header, side nav, main content surface) and shared components (buttons, inputs, selects, cards, tables, dialogs, menus) with liqui-design components or its glass treatment, so all six apps pick up the look.
- Update DESIGN.md: replace the color tokens with the `--lq-*` tokens, describe glass surfaces, and keep the existing workflow emphasis and accessibility rules (visible focus, labelled statuses, WCAG AA text contrast).
- Keep existing behaviour, routes, and data access unchanged.

## Assumptions

- Text uses `--lq-text` / `--lq-text-dim`, which are light colours in both themes. The canvas behind glass surfaces is therefore a dark or tinted backdrop that keeps WCAG AA contrast.
- `--lq-accent` replaces the old primary colour for primary actions, links, and focus rings.
- Domain screens use shared components, so restyling those components covers them. Domain markup changes only where a screen uses its own styles that conflict with the glass look.

## Impact

- Capability: `design-system` (ADDED requirements).
- Affected code: `packages/nextjs/*` shared UI and app-shell styles and components, root and package `package.json` and lockfile, `DESIGN.md`, plus any app screens that override shared styles.
