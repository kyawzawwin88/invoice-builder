## Why

Issue #199 asks that cross-border businesses capture the invoice currency, settlement currency, exchange rate and rate date. A draft already has an invoice currency, but there is no place for the currency the business is paid in or the rate it agreed.

## What Changes

- Add an optional settlement part to an invoice draft: settlement currency, exchange rate and rate date.
- The Cross-border app turns it on. Its new and edit invoice pages show the three fields next to the existing invoice currency, and the invoice page shows the saved values.
- The server validates the three values together with the rest of the draft and stores them on it.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds the optional settlement currency, exchange rate and rate date.

## Impact

- `packages/nextjs/invoice`: validation, storage, editor fields and detail rows for the optional settlement part.
- `packages/nextjs/workspace`: passes the app's choice to the pages and server actions.
- `apps/cross-border`: turns the part on in `src/domains/multi-currency-billing/`.
- The other five apps do not turn it on. Their pages, stored data and behaviour stay the same.
- Stored data: an optional `settlement` object on an invoice. No migration, dependencies, events or external calls.

## Assumptions (not stated in the issue)

- D1. Settlement is optional on a draft. An empty settlement currency means the invoice is settled in its own currency, and nothing is stored.
- D2. When a settlement currency is chosen, it must differ from the invoice currency, and the rate and rate date are both required.
- D3. The rate is how many units of the settlement currency one unit of the invoice currency buys. The form says so in words.
- D4. The rate is greater than 0, with at most 10 digits before and 8 after the decimal point. It is stored as decimal text, so no precision is lost to floating point.
- D5. The rate date is a real calendar date and is not in the future, by the same rule as the date of a recorded payment.
- D6. The user types the rate. No rate is fetched from a provider.
- D7. An app that does not turn the part on ignores any settlement values a client submits.

Out of scope: converted amounts, and freezing the rate in the issued snapshot (#200); settlement reconciliation and exchange differences (#201); PDFs; customer defaults for settlement.
