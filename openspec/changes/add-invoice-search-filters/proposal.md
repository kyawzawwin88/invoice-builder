## Why

Issue #165 (https://github.com/kyawzawwin88/invoice-builder/issues/165) asks for a way to find invoices in the list added by #164. Today an owner must scan every row to find one customer's invoices, one invoice number, or everything overdue.

## What Changes

- Search `/invoices` by customer name or invoice number (`q` in the URL).
- Filter `/invoices` by one invoice status (`status` in the URL). Search and status combine.
- Keep the selection in the URL, so a reload, a shared link and browser back or forward show the same view.
- Say how many invoices are shown and which filters apply, with one **Clear filters** link, and show a separate empty state when nothing matches.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `invoice`: adds search, a status filter, URL state and a no-match state to the invoice list.

## Impact

- `packages/nextjs/invoice` (query parsing, filtering, list view) and `packages/nextjs/workspace` (`InvoicesPage` reads `searchParams`), with tests. All six apps share this page; no app-specific code.
- No new dependencies, tokens or styles are expected: the customer list's search and filter classes are reused.

## Assumptions

- The statuses are the existing `InvoiceStatus` values: draft, due soon, overdue and paid. New statuses belong to #172.
- One status at a time is enough; an unknown status in the URL means no status filter.
- Rows are filtered on the server after the owner-scoped read, as the customer list does, because customer names live in the customer domain.
- Out of scope: sorting, date or amount filters, pagination, the invoice detail page (#166) and number assignment (#168).
