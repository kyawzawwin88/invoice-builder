## Why

Issue #161 (https://github.com/kyawzawwin88/invoice-builder/issues/161) asks for line items in the draft-invoice editor, so a draft can list what is being billed. Validation, persistence rules and totals follow in issues #162 and #163.

## What Changes

- Add a line-items section to the shared draft-invoice editor: an "Add line item" control and, per row, labelled description, quantity and unit price inputs plus a "Remove line item N" button.
- Hold rows as raw form text in editor client state and submit them in one hidden `lineItems` JSON field.
- Read the submitted rows with a tolerant parser (missing or malformed input yields no rows) and echo them in `InvoiceFormState`.
- Add optional `lineItems` to `InvoiceDoc` and a `lineItemsOf` mapping that returns `[]` for drafts saved before line items existed.

## Capabilities

### New Capabilities

- `invoice-line-items`: add, edit and remove line-item rows in the draft editor.

### Modified Capabilities

None.

## Impact

- `packages/nextjs/invoice` only: `editor.tsx`, new `line-items.ts` and `line-items-editor.tsx`, `actions.ts`, `validation.ts`, `store.ts`, `views.ts`.
- Uses shared `@invoice-builder/nextjs-app-shell` glass components and default `--lq-*` tokens. No app imports, new tokens or app-specific branches.
- No MongoDB writes of line items yet; existing drafts need no migration.

## Assumptions

- A1: Rows are strings (no numeric coercion, no validation, no totals); those belong to #162 and #163.
- A2: The editor accepts an optional `initialLineItems` prop that defaults to `[]`; wiring stored rows into app pages arrives with persistence.
