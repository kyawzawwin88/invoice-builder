## Why

GitHub issue #113 (https://github.com/kyawzawwin88/invoice-builder/issues/113): change the body font size from 16px to 14px.

## What Changes

- Set the shared `body` font size to 14px in the app-shell stylesheet. Controls that use `font: inherit` follow it.
- Set the side navigation item text (`.ib-glass-button__control`) to 14px so it matches body text.
- Update the Typography section of DESIGN.md to say 14 px body text.
- No change to headings (28–32px), amounts (24px), labels (14px), spacing, or 44px touch targets.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell/src/styles.css`, `styles.test.ts`, DESIGN.md.
