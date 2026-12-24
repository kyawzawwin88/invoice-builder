## Why
Issue #185 (https://github.com/kyawzawwin88/invoice-builder/issues/185) asks for one invoice draft per recurring series and billing period, including on retries. A saved series (#184) holds its invoice defaults and schedule, but the scheduled run only charges autopay. No invoice is created.

## What Changes
- The existing scheduled run creates an invoice draft from each due series template before it handles autopay.
- The draft records its series and billing period. The database allows one invoice per owner, series and period, so a retry or a concurrent run reuses the first draft.
- A drafted series moves to its next period even when the customer has autopay off.
- Schedules saved without defaults behave as before and get no draft.

## Capabilities

### Modified Capabilities

- `customer`: due recurring series produce invoice drafts.

## Impact
- `apps/freelancers`: the recurring-invoicing run and its two existing run routes, whose summaries gain draft counts.
- `packages/nextjs/invoice`: an optional recurring source on an invoice, a unique partial index, and an idempotent draft creation method.
- Existing invoices have no recurring source and stay outside the index. No migration.
- Out of scope: pause, resume and next-run controls (#186), issuing, numbering, sending, payment records, new UI and other apps.
