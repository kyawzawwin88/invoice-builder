## Why

GitHub issue #120 (https://github.com/kyawzawwin88/invoice-builder/issues/120): apply the liquid glass form and input treatment to the customer form and the invoice form. Today both forms use plain native controls and a plain accent-filled button, so they do not match the glass nav, list table, and toggle controls.

## What Changes

- The app-shell package adds `GlassInput`, `GlassSelect`, and `GlassTextarea` (`glass-field.tsx`): each is a `LiquiGlass` surface (via `GlassSurface`) around the real native `<input>`, `<select>`, or `<textarea>`, so labels, `aria-invalid`, `aria-describedby`, keyboard and form submission behave as before. They are exported with the existing `GlassButton`.
- A new shared partial `styles/glass-forms.css` styles the form container (12 px radius, `--ib-control-border` rim), the glass field controls (44 px min height, `--lq-text`, `--lq-highlight` hover, 3 px `--lq-accent` focus ring, `--ib-danger` outline when invalid), and form buttons (glass button, `--lq-highlight` fill, disabled state). Labels and `role="alert"` error text keep the shared `--ib-text` / `--ib-danger` tokens, which have AA contrast in both themes.
- `CustomerForm`, `ContactForm` (customer package) and `InvoiceEditor` (invoice package) use these shared components for every input, select, textarea, and submit button. No field, validation, action, or route changes.
- The invoice package gains a workspace dependency on `@invoice-builder/nextjs-app-shell` (same technical foundation).
- `DESIGN.md` Forms rule names the glass form primitives.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell` (`glass-field.tsx`, `styles/glass-forms.css`, `styles.css`, `index.ts`, tests), `packages/nextjs/customer` (`form.tsx`, `contact-form.tsx`), `packages/nextjs/invoice` (`editor.tsx`, `package.json`, `vitest.config.ts`), `DESIGN.md`. All six apps pick it up through the shared packages; no app code changes.
- Out of scope: page background (#118), theme scope (#124), invoice-form customer creation (#136), customer form reorganisation (#134), the invoice editor's "Add new customer" button.
