## Why

GitHub issue #98 (https://github.com/kyawzawwin88/invoice-builder/issues/98): the apps should use the Google font Montserrat. The shared stylesheet named "DM Sans" but nothing loaded the font file, so every screen fell back to the system font.

## What Changes

- Load Montserrat once with `next/font/google` (latin subset, `display: swap`, CSS variable `--font-montserrat`) in a shared `RootDocument` component in `@invoice-builder/nextjs-app-shell/root-document`. All six app root layouts render it instead of their own `<html>`/`<body>`.
- Set the app-wide `font-family` to `var(--font-montserrat), Montserrat, system-ui, -apple-system, "Segoe UI", sans-serif`, and make buttons and form fields inherit it.
- Replace DM Sans with Montserrat in DESIGN.md and README.md.
- No size, weight, tabular-numeral, colour, or layout changes.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell/src/root-document.tsx`, `styles.css`, `package.json`, the six `apps/*/src/app/layout.tsx`, DESIGN.md, README.md.
