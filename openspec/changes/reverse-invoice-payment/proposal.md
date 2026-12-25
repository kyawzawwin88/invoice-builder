## Why

An owner who records a wrong payment cannot correct it. The invoice then shows too little owed, or shows as paid when it is not. Issue #176.

## What Changes

- The owner reverses a recorded payment from the invoice detail page, in all six apps, and must give a reason.
- The payment stays as it was. The reversal is added beside it as a second entry with the opposite amount, the reason and the time, and both are shown.
- The balance is recalculated in the same write. An invoice that recorded payments had settled becomes open again.

## Decisions

- R1. A reversal is an appended entry in the invoice's existing `payments`, with a negative amount, a reason, the time it was made and the payment it reverses. The balance is still the issued total minus the sum of the entries. Entries are never edited or removed.
- R2. A payment is identified by its amount, date and reference, which #174 keeps unique per invoice. No id is added and there is no migration.
- R3. A reversal is for the full amount and is final. A payment is reversed at most once, and a reversal cannot be reversed. The one conditional write enforces this, also for concurrent submissions.
- R4. When the recorded payments had covered the total, the write sets the status to issued and clears `paidAt`. Due soon and overdue are derived on read as before. An invoice marked paid without payments that cover its total stays paid.
- R5. `paidAt` on a later settlement is the latest date among payments that are not reversed.
- R6. A reversed payment still counts for the duplicate check, so a late retry of the original submission cannot restore it. Recording it again needs a different reference.
- R7. The void rule is unchanged: an invoice with any payment entry cannot be voided.

## Capabilities

### Modified Capabilities
- `invoice`: a recorded payment can be reversed.

## Impact

`packages/nextjs/invoice` (store, rules, service, action, view), `packages/nextjs/workspace` (detail page and actions), and each app's `src/app/actions.ts`. New optional fields on payment entries. No new dependencies, tokens or events.

Out of scope: partial reversals, editing a payment, refunds through a payment provider, voiding after a reversal, customer views and statements (#177).
