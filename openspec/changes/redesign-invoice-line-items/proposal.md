## Why
Each line item was a stack of full-width fields labelled "Description 1", "Quantity 1", "Unit price 1". A short invoice filled several screens, and no line showed what it came to.

## What Changes
- Line items are one table: description, quantity, unit price with the currency mark, the amount of the line, and a remove button.
- The form starts with one blank row. Saving already drops blank rows.
- Enter moves down the column, and adds a row after the last one. It does not submit the invoice from a line item field.
- Errors of a row show under it at full width.
- The form is grouped into Bill to, Invoice details and Line items. Totals sit under the Amount column.
- On narrow forms each row becomes a compact card.

## Impact
- Affected specs: invoice-line-items
- Affected code: `packages/nextjs/invoice`, `packages/nextjs/app-shell`. All six apps get the change.
- Uses the calculation of `calculate-invoice-totals`. Nothing stored changes.
