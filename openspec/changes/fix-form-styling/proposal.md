## Why

GitHub issue #34 (https://github.com/kyawzawwin88/invoice-builder/issues/34): forms such as `/login`, `/register`, and `/customers/new` render as unstyled browser-default HTML. The shared stylesheet `@invoice-builder/nextjs-app-shell/styles.css` only styled the inline customer search form (`.ib-search`); the auth, customer, and invoice forms have no class names and matched no rule.

## What Changes

- Add one form block to the shared app-shell stylesheet that styles every form inside the app shell (except `.ib-search`) with DESIGN.md tokens: card surface, spacing, bold labels, 44px controls with a 3:1 border, primary button, visible `:focus-visible` rings, and error text.
- No markup, behaviour, validation, or per-app CSS changes. All six apps already import the shared stylesheet.
- Add a unit test guarding the form selectors.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell/src/styles.css`, `styles.test.ts`.
