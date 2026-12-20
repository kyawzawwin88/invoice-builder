## Why

Issue #20 (https://github.com/kyawzawwin88/invoice-builder/issues/20) asks for payment behaviour insights per customer, so a user can see who pays late. Today the customer pages show invoices and totals but nothing about how a customer pays.

## What Changes

- Customer detail page `/customers/[id]` shows average days to pay and on-time rate, or a "not enough data" state, and a late-payer flag.
- Customer list shows the late-payer flag on each row.
- Add the pure rule `paymentInsightsOf` and its named thresholds to `packages/nextjs/invoice`.
- Record `issuedAt`, `dueDate` and `paidAt` on invoices (all nullable, additive). `paidAt` is set when an invoice becomes paid and cleared when it leaves paid.
- Compute the list flags in one workspace-scoped aggregated load, not one query per row.

Out of scope: payment collection, autopay, CSV export, customer portal, accounting or ledger.

## Assumptions

- A1. Only fully paid invoices count. Days to pay = paid date minus issue date, in whole days. On time = paid date on or before the due date. On-time rate = on-time paid / paid.
- A2. Enough data = at least 3 paid invoices (`MIN_PAID_INVOICES`); fewer shows "not enough data".
- A3. Late payer = (enough data AND on-time rate below 50%, `LATE_ON_TIME_RATE`) OR an open invoice more than 30 days past due (`SEVERELY_OVERDUE_DAYS`).
- A4. Draft and void invoices are excluded.
- Q1. Migration is additive and nullable with no backfill. A paid invoice missing `issuedAt`, `dueDate` or `paidAt` is excluded from the metrics, never approximated.
- Q2. List flags come from one aggregated owner-scoped query.

## Impact

- Known dependency: invoice issuing and mark-paid do not exist yet, so app-created invoices show "Not enough data" until that separate lifecycle feature sets the dates (see design.md).

- Affected specs: new capability `customer`.
- Affected code: `packages/nextjs/invoice` (rule, store, service, insights view), `packages/nextjs/customer` (list row flag, flag badge), `packages/nextjs/workspace` (composition).
