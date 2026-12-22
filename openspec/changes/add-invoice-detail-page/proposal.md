## Why

Issue #166 asks that a signed-in user open any of their invoices from the invoice list or a customer's invoice history and read it. Today the only way to see an invoice is its edit form.

## What Changes

- Add a read-only `/invoices/[id]` page to each of the six apps, guarded by `auth.requireSession()`, showing billing details, dates, line items, totals and the actions available today.
- Add a `detail` service method to the shared invoice package that reads one owner-scoped invoice once, plus a shared `InvoiceDetail` view.
- Compose the invoice with its customer in the shared workspace `InvoiceDetailPage`, so the invoice and customer domains do not import each other. Each app's route only re-exports that page.
- Point invoice list rows and customer invoice history rows at the detail page.
- Now that `/invoices` is a page, the breadcrumb links **Invoice** and shows an invoice id as "Details".

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds the detail page; list and customer history rows open it.
- `page-breadcrumbs`: the trail covers the invoice detail route.

## Impact

- New `detail.ts` and `invoice-detail-view.tsx` in `packages/nextjs/invoice`; `InvoiceDetailPage` in `packages/nextjs/workspace`; `src/app/invoices/[id]/page.tsx` in each app, with tests.
- `packages/nextjs/app-shell`: breadcrumb trail and a few detail-page layout rules using existing tokens.
- No new dependencies, tokens, events or external calls. No stored data changes.

## Assumptions (leader-decided)

- The route is `/invoices/[id]` in all six apps. Shared data and view live in `packages/nextjs/invoice` and page composition in `packages/nextjs/workspace`; no app-specific branches.
- The invoice is read once, scoped to the signed-in owner and the app's own database. An unknown, malformed or other owner's id gives the standard not-found response.
- Billing details are customer name, billing address, currency, payment terms, tax rate and the invoice number when assigned. A customer that cannot be found reads "Unknown customer"; an archived customer keeps their name.
- Dates are created, issued, due and paid; a missing date shows "–".
- Totals come from `storedTotals`, in minor units of the invoice currency. Line amounts reuse `computeTotals` for one row. No new arithmetic.
- Invoices saved before line items or totals existed still render, with an empty line-items state.
- Actions are only those that exist today: **Edit**, and the existing `SendInvoiceEmail` control reused unchanged. Like the edit page, the send control is omitted when the customer cannot be found.
- The redirect after creating a draft stays on the edit page.
- Out of scope: issue readiness and issuing (#167 to #170), restricting edits to drafts (#171), status changes (#172), void (#173), payments (#174 to #176), real amounts in customer views (#177), PDF (#178, #179), delivery changes (#180, #181).
