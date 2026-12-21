## Why

Issue #163 (https://github.com/kyawzawwin88/invoice-builder/issues/163) asks for invoice subtotal, tax and total calculated on the server with the invoice currency's precision, so the editor and the saved invoice show the same amounts. Line-item input validation came with #162.

## What Changes

- Add one pure function in `packages/nextjs/invoice/src/totals.ts` that computes subtotal, tax and total from line items, currency and tax rate in integer minor units.
- Use ISO 4217 minor-unit precision for every currency in `CURRENCIES`: JPY has 0 decimals, every other listed currency has 2.
- Compute the totals in the service on create and update, and store them on the draft. Nothing the client sends is used for totals.
- Show subtotal, tax and total live in the editor through the same function, and show the stored amounts when a saved draft is reopened. Amounts are formatted in the invoice currency with its own decimals.
- Add `totals` to the invoice service so the shared edit page can pass the stored amounts to the editor.

## Capabilities

### New Capabilities

- `invoice-totals`: calculation, storage and display of invoice subtotal, tax and total.

### Modified Capabilities

None.

## Impact

- `packages/nextjs/invoice/src`: `totals.ts`, `totals-summary.tsx`, `editor.tsx`, `service.ts`, `store.ts`, `views.ts`.
- `packages/nextjs/workspace/src/pages-invoice.tsx`: reads the draft's totals for the edit page, which all six apps share. No app imports, app-specific branches or new `--lq-*` tokens.
- Existing drafts need no migration.

## Assumptions

- A1. Each line amount (quantity × unit price) is rounded to the currency's precision. The subtotal is the sum of the line amounts. Tax is subtotal × rate ÷ 100, rounded once. Total is subtotal plus tax. Rounding is half away from zero.
- A2. One invoice-level tax rate applies to the subtotal. Per-line tax, discounts and tax-inclusive prices are out of scope.
- A3. Line-item input validation (at most 2 decimals) from #162 is unchanged. Zero-decimal currencies round through A1.
- A4. A draft without stored totals gets them computed when read, and stored on its next save. There is no migration.
- A5. Issuance, PDFs, payments and multi-currency conversion are out of scope (#167 and later, #199–#201).
