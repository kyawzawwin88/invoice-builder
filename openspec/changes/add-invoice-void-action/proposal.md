## Why

An invoice issued by mistake cannot be withdrawn. It stays owed, shows as overdue and can be paid. Deleting it would break numbering and history. Issue #173.

## What Changes

- The owner voids an issued invoice from its detail page, giving a reason, in all six apps.
- The invoice keeps its number, dates, snapshot, lines and totals, and gains the reason, who voided it and when.
- A voided invoice shows and filters as **Void**, takes no payment, and counts toward no open, overdue or payment-behaviour figure.

## Decisions

- V1. An invoice with any recorded payment, or one that shows as paid (marked paid without payments, or a known total of zero), cannot be voided. Payment reversal is #176. A draft cannot be voided.
- V2. Void is a stored status. The reason, actor and time are stored in one `voided` object, written by the same update that sets the status.
- V3. The write itself requires the owner, an open stored status and no recorded payments, so a void and a payment cannot both succeed. The payment write already requires an open status.
- V4. The status write (`setStatus`) never moves an invoice out of void, and cannot set void.
- V5. The reason is 1 to 500 characters after trimming.
- V6. The actor is stored as the user id from the session. Only the owner can see or void an invoice, so the page shows the signed-in user's email when it matches that id, and the id otherwise. No email address is copied onto the invoice.
- V7. No migration. Invoices without `voided` read as before.

## Capabilities

### Modified Capabilities
- `invoice`: an issued invoice can be voided.

## Impact

`packages/nextjs/invoice` (status, rules, store, service, action, views), `packages/nextjs/workspace` (detail page), and each app's `src/app/actions.ts`. One new status value and one optional stored field. No new dependencies, tokens or events.

Out of scope: un-voiding, bulk voiding, credit notes, emails about voiding, changes to invoice emails, reusing a voided invoice's timesheets or milestones, payment history (#175), payment reversal (#176), real amounts in customer views (#177).
