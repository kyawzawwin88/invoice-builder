## Why

Issue #200 asks to show converted amounts and to preserve the selected exchange rate at issuance. Settlement currency, rate and rate date are captured on a draft (#199), but nothing converts the totals, and an issued invoice still reads them from the live field.

## What Changes

- An invoice with settlement details shows its subtotal, tax and total in the settlement currency beside the originals.
- Issuing stores the settlement currency, rate, rate date and converted amounts in the invoice snapshot.
- An issued invoice shows its settlement from the snapshot.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds converted amounts and freezes the settlement at issuance.

## Impact

- `packages/nextjs/invoice`: conversion rule, snapshot, detail read, totals display and messages.
- `packages/nextjs/app-shell`: layout of two totals side by side. No new tokens or components.
- Stored data: an optional `settlement` object in `snapshot`. No migration, dependencies, events or external calls.
- The PDF request, emails, statements, portal and reminders are unchanged.

## Assumptions (not stated in the issue)

- D1. The rate is units of settlement currency per 1 unit of invoice currency. Conversion uses exact integer arithmetic and rounds half away from zero to the settlement currency's own decimals, allowing for different decimals in the two currencies (JPY has 0).
- D2. The invoice page shows converted subtotal, tax and total beside the originals, with settlement currency, rate and rate date. The subtotal and the total are each converted directly and rounded once. The converted tax is the converted total minus the converted subtotal, so the three add up and the total is the exact conversion.
- D3. A draft shows amounts converted from its current totals and rate. Issuing stores `snapshot.settlement` with currency, rate, rate date and converted amounts, in the same conditional write as the rest of the snapshot.
- D4. An issued invoice shows its settlement from the snapshot, so later writes to live fields cannot change it.
- D5. No migration. An invoice issued after #199 but before this change (live settlement, snapshot without one) keeps showing currency, rate and rate date, with no converted amounts: none were frozen. Nothing is written back. An invoice that left draft without a snapshot gets no converted amounts either.
- D6. An invoice without settlement details, and the other five apps, keep their current pages, stored data and responses. A snapshot without settlement has no `settlement` key.
- D7. Converted amounts are held and stored as decimal text of integer minor units and formatted from that text, so no value is too large to be exact and issuing never fails because of size. A rate has at most 10 digits before the decimal point.

Out of scope: settlement reconciliation and exchange differences (#201), fetching rates, PDFs, emails, CSV files, and a live conversion preview in the editor.
