## Decisions

- **D1 Pure rule.** `paymentInsightsOf(paid, open, now)` in `packages/nextjs/invoice/src/payment-insights.ts` takes each paid invoice's issue, due and paid dates and each open invoice's due date. It returns `{ enough: false, paidCount, latePayer }` or `{ enough: true, paidCount, averageDaysToPay, onTimeRate, latePayer }`. It does no I/O.
- **D2 Days.** Whole days use UTC calendar days (`Math.round` of the millisecond difference over 86 400 000 after truncating each date to its UTC day). On time compares UTC days, so a payment on the due date is on time.
- **D3 Data.** `InvoiceDoc` gains nullable `issuedAt`, `dueDate`, `paidAt`; `status` widens to `InvoiceStatus`. Existing documents lack the fields and read as null. Nothing is backfilled.
- **D4 Paid transition.** The service's `setStatus` sets `paidAt` to now on a transition into paid, keeps it when already paid, and clears it when leaving paid.
- **D5 Scoping.** Every read matches `ownerId` (the workspace owner) in the app's own database, like the existing invoice queries. The list uses one database aggregation (`paymentRecordsByCustomer`): `$match` the owner's issued invoices, `$project` only customer id, status and the three dates, `$group` by customer. The service then applies `paymentInsightsOf` per group, so the detail page and the list share one rule and the rule is not reimplemented in MongoDB.
- **D6 Ownership of code.** The invoice package owns the rule and the insights section; the customer package only renders a flag on a list row and takes it as a prop. The workspace composition layer wires them, so domains do not import each other.
- **D7 Open invoice.** `OPEN_STATUSES` (due-soon, overdue) from `status.ts`. An open invoice is severely overdue when `now` is more than 30 days after its due date. An open invoice without a due date is ignored.

## Known dependency

No production path issues an invoice or marks it paid yet: invoices save only as drafts, and nothing sets `issuedAt`, `dueDate` or `paidAt`. Until an invoice issuing and mark-paid lifecycle feature writes them, app-created invoices stay out of the metrics and the pages show "Not enough data". That lifecycle is a separate feature and is out of scope here; `service.setStatus` already stamps and clears `paidAt` for it to use.
