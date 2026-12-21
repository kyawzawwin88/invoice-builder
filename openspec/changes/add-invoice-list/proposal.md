## Why

Issue #164 asks that each Invoice Builder app show a signed-in user their invoices in one list: customer, invoice number, date, total and status. Today an invoice can only be reached by knowing its edit URL, and the Invoice navigation item and dashboard card open the new-invoice form.

## What Changes

- Add a `/invoices` route to each of the six apps, guarded by `auth.requireSession()`, listing only the signed-in user's invoices stored in that app's own database.
- Add an owner-scoped `listOwned` store query and a `list` service method to the shared invoice package, plus a shared `InvoiceList` view built on `ListTable` and `GlassButton`.
- Compose invoice rows with customer names in the shared workspace `InvoicesPage`, so the invoice and customer domains do not import each other. Each app's route only re-exports that page.
- Point the side navigation Invoice item and the dashboard Invoices card at `/invoices`.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds the invoice list, its columns, ordering, empty state and owner and app scoping.
- `app-shell`: the Invoice navigation item and the dashboard Invoices card open the list.

## Impact

- New `list.ts`, `invoice-list-view.tsx` in `packages/nextjs/invoice`; `listOwned`, `list`, `storedTotals` additions; `InvoicesPage` in `packages/nextjs/workspace`; `src/app/invoices/page.tsx` in each app, with tests.
- No new dependencies, tokens or styles: the list uses the existing `ib-table`, `ib-badge` and `ib-empty` classes.

## Assumptions (leader-decided)

- Shared service, store query and view live in `packages/nextjs/invoice`; apps add only a thin route page. No app-specific branches in shared packages.
- Totals reuse the server-computed `InvoiceDoc.totals` from #163. An invoice saved before totals existed falls back to the existing `computeTotals` over its stored rows through one shared `storedTotals` helper; no new maths.
- Status uses the existing `InvoiceStatus` and `STATUS_BADGES`.
- Customer name comes from the customer service's `listSummaries`, which includes archived customers. An invoice whose customer is not found shows "Unknown customer".
- No invoice number field exists yet, so the optional `number` is read when present and the column shows "—" otherwise. Nothing assigns numbers in this change.
- Date is the issue date when present, else the creation date. Order is newest date first; ties keep newest-created first.
- Rows link to the existing `/invoices/[id]/edit`; the empty state and toolbar link to `/invoices/new`.
- The breadcrumb for `/invoices` stays as is (unlinked "Invoice"), since the detail page is #166.
- Out of scope: search and filters (#165), invoice detail page (#166), pagination, invoice numbering.
