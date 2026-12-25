## Why

An owner who is paid by bank transfer, cash or cheque cannot record it. An invoice has a paid status and date but no payments, so nothing knows how much is still owed. Issue #174.

## What Changes

- The owner records a payment (amount, date, reference) on an issued, unpaid invoice from its detail page, in all six apps.
- The server refuses an amount above the remaining balance, and the same payment submitted twice. Both conditions are part of the single database write, so they also hold for concurrent submissions.
- A payment that brings the balance to zero marks the invoice as paid.

## Decisions

- P1. Payments are stored on the invoice document. The invoice owns its total, so the balance check, the duplicate check and the write are one atomic update, with no transaction.
- P2. Amounts are integers in the invoice currency's minor units, parsed from text without float arithmetic. The currency is the invoice's own; other settlement currencies are #201.
- P3. Remaining balance is the issued total minus the recorded payments. An invoice already marked paid without recorded payments has a balance of zero.
- P4. A payment is a duplicate when the invoice already has one with the same amount, date and trimmed reference. The reference is therefore required. Two real payments that match need different references.
- P5. The date is a calendar day, from the invoice's issue date as shown (UTC) up to today in the time zone furthest ahead (UTC+14), so no user is refused their own today.
- P6. At a zero balance the same write sets the status to paid and `paidAt` to the latest payment date, so paid invoices leave every open-invoice list. A partial payment leaves the status and `paidAt` unchanged.
- P7. No migration. An invoice without payments reads as before.

## Capabilities

### Modified Capabilities
- `invoice`: manual payments can be recorded against an issued invoice.

## Impact

`packages/nextjs/invoice` (store, service, validation, action, view), `packages/nextjs/workspace` (detail page and actions), and each app's `src/app/actions.ts`. One new optional stored field. No new dependencies, tokens or events.

Out of scope: partially paid and due status (#172), void (#173), payment history and balances elsewhere (#175), reversal (#176), customer view amounts (#177), payment import (#187), foreign-currency settlement (#201).
