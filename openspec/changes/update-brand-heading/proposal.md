## Why

GitHub issue #95 (https://github.com/kyawzawwin88/invoice-builder/issues/95): the "Invoice Builder" label in the left navigation is a plain span with no visual weight. It should be a bold, visible, eye-catching brand heading.

## What Changes

- The brand label in `packages/nextjs/app-shell` becomes a semantic heading (`h2.ib-brand`) inside its own brand section (`.ib-brand-section`) at the top of the nav, separated from the app switcher and nav links by a divider.
- The heading is bold (weight 800), larger than nav item text, and colored with the existing `--ib-primary` accent token, which keeps WCAG AA contrast in light and dark themes.
- Style and markup only. No logo asset and no font change (font is tracked in #98).

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell` (`app-shell.tsx`, `styles.css`, tests).
- No new dependency. The `aside` landmark label and the `Invoice Builder apps` navigation label are unchanged.
