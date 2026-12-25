## Why

An owner cannot see which invoices still need money. Issuing stores `issued` and nothing moves an invoice to due soon or overdue as days pass, and a partial payment leaves the status unchanged. Issue #172.

## What Changes

- An issued invoice shows its payment status: Unpaid, Partially paid or Paid.
- An issued invoice with a remaining balance also shows Due soon or Overdue when its due date calls for it.
- The invoice list, the invoice detail page and the customer's Invoices tab show the same statuses, in all six apps.
- The list's status filter offers Draft, Unpaid, Partially paid, Paid, Due soon and Overdue.

## Decisions

- S1. Both statuses are derived on the server when an invoice is read, by one pure rule in the invoice package. Nothing is written, so a status is never stale and needs no job or migration.
- S2. Payment status comes from the recorded payments and the issued total (`remainingBalanceOf`). An invoice stored as paid is Paid, also without recorded payments. An issued invoice with nothing left to pay is Paid when its amount is known: it has stored totals or line items, so a known zero total is Paid. An issued invoice saved before amounts existed (no snapshot, stored totals or line items) has an unknown amount: unless stored as paid, it stays open and Unpaid, keeps its due flag, and stays in the open counts, statements and portal rows.
- S3. Days are UTC calendar days, as dates are shown. Overdue starts the day after the due date. Due soon is the due date and the 7 days before it. The issue names no window, so 7 days is an assumption, kept in one constant.
- S4. The due flag is separate from the payment status, because a partially paid invoice can also be overdue. Drafts and paid invoices never have one.
- S5. An invoice without a due date has no day to compare, so it keeps the due-soon or overdue status it was stored with.
- S6. The status filter keeps its single `status` URL parameter. A value matches the payment status or the due flag. Unknown values, now including `issued`, are ignored as before.
- S7. Customer rows carry the derived due status, so the Overdue and Open invoices counts agree with the badges. Values sent to the statement worker stay within its existing contract.

## Capabilities

### Modified Capabilities
- `invoice`: invoices show a payment status and a due-date flag.

## Impact

`packages/nextjs/invoice` (rule, service, list, filter and views) and, where they compose those views, `packages/nextjs/workspace`. No stored fields, dependencies, tokens or events are added.

Out of scope: void (#173), payment history and total paid (#175), reversal (#176), real amounts in customer views (#177), sending reminders (#183).
