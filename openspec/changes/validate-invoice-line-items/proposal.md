## Why

Issue #162 (https://github.com/kyawzawwin88/invoice-builder/issues/162) asks the server to validate the draft line items added in #161, show each error on its row, and persist valid rows so a reopened draft shows them. Totals follow in #163.

## What Changes

- Validate every submitted row on create and update in `validation.ts`, beside the existing draft rules: description trimmed, required, at most 500 characters; quantity greater than 0 with at most 2 decimals; unit price 0 or more with at most 2 decimals.
- Drop a row whose three fields are blank instead of reporting an error.
- Block the whole save on any row error or field error, and return per-row errors keyed by row index and field alongside the echoed rows.
- Render each row error next to its input with `aria-invalid` and `aria-describedby`, through the shared glass components.
- Store valid rows on the draft with numeric quantity and unit price; map them back to form text when the draft is opened. Drafts without `lineItems` open with no rows.
- Pass the stored rows to the editor from the shared edit-invoice page, which all six apps use.

## Capabilities

### New Capabilities

- `invoice-line-items`: validation, per-row errors and persistence of draft line items. It sits beside the `add-invoice-line-items` change, which introduces the same capability for the editor UI.

### Modified Capabilities

None.

## Impact

- `packages/nextjs/invoice/src`: `line-items.ts`, `line-items-editor.tsx`, `editor.tsx`, `validation.ts`, `actions.ts`, `service.ts`, `store.ts`.
- `packages/nextjs/workspace/src/pages.tsx`: reads the draft's rows for the edit page. No app imports, app-specific branches or new `--lq-*` tokens.
- Existing drafts need no migration.

## Assumptions

- Row rules, blank-row drop and whole-save blocking are as listed above (A1–A3).
- Totals are out of scope (#163).
- Row errors are keyed by the row's index in the submitted list, blank rows included, so they line up with the rows on screen.
