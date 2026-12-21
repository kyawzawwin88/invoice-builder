## Why

Issue #207 (https://github.com/kyawzawwin88/invoice-builder/issues/207) asks for a polished customer list: no repeated "Search customers" label above the search box, a clear busy state on the export button, and a message when the export ends. The list is the shared customer package, so all six apps change together.

## What Changes

- The customer list search box no longer shows a visible "Search customers" label. Its accessible name stays "Search customers".
- While the CSV export is starting or its job is running, the export button is disabled and shows an in-button loading indicator (`aria-busy`, indicator `aria-hidden`, accessible name unchanged). It is enabled again when the export finishes, fails, or cannot be found or started.
- New shared `Toast` in `@invoice-builder/nextjs-app-shell`: a glass surface with success and error tones, auto-dismiss, a Dismiss button, `role="status"` or `role="alert"`, and reduced-motion support.
- The export shows a success Toast ("Your export was downloaded.") or an error Toast (the existing failure message). The inline status and alert text for these outcomes is removed.
- `DESIGN.md` documents the Toast pattern and the label-free search box.

## Capabilities

### Modified Capabilities

- `customer-management`: customer list search label and export feedback.
- `app-shell`: the shared Toast.

## Impact

- `packages/nextjs/customer/src` (`list-filters.tsx`, `export-customers.tsx`, tests); `packages/nextjs/app-shell/src` (`toast.tsx`, `index.ts`, `styles/forms.css`, tests); `DESIGN.md`. Shared by all six apps; no app-specific code. The CSV import page is not changed (issue #205).

## Assumptions

- Issue item 3 says "after upload". The customer list page has no upload; its only file operation is the CSV export, so it is read as the export outcome. The import page is unchanged; the Toast stays reusable so import can adopt it later.
- Smallest slice: no global toast provider. The export component renders the Toast directly, one at a time.
- Auto-dismiss is 6 seconds for both tones; `duration` is a prop.
- Out of scope: stacking several Toasts, a toast provider or hook, import feedback.
