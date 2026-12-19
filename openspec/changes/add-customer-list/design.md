## Context

Customers and invoices live in each app's own MongoDB database. Invoices are drafts only: they have no totals, no issued state, and no payments. A domain must not import another domain (ArchUnitTS `domainImports`).

## Decisions

1. **A1. Outstanding amount** is the total of issued, unpaid invoices. No invoice can be issued yet, so every customer shows 0 formatted in the customer's default currency. No invoice totals or payment state are invented. Sorting by outstanding amount is supported (ties broken by name), so it orders correctly once issuing exists.
2. **A2. Last invoice** is the most recent invoice by creation date for that customer in that app, owner-scoped, drafts included. A customer without an invoice shows "No invoices" and sorts last in both directions.
3. **A3. Composition at the route level.** The invoice domain exposes `lastInvoiceDates(ownerId)` returning a `Map<customerId, Date>`. The customer domain owns search, sort, and row building over plain inputs and imports no invoice types. The `/customers` page calls both services and combines the results.
4. **A4. Search and sort state lives in the URL**: `?q=&sort=name|outstanding|lastInvoice&dir=asc|desc`. Search is a case-insensitive, trimmed substring match on name and billing email. Query values are whitelisted; invalid values fall back to the defaults (no search, sort by name, ascending). `q` is capped at 100 characters. The default order is name ascending.
5. **Server-rendered, no client JS.** Search is a GET form and sort controls are links, so the list works without scripts and the URL can be shared or reloaded.
6. **Ownership.** The list reads through the existing owner-scoped `listOwned`, and the last-invoice read matches on `ownerId`, so another user's customers and invoices never appear.
7. **Responsive layout.** A table on wide screens; on narrow screens each row stacks as a labeled card. Sort controls are a visible group of links above the table so they stay reachable at every width. Active sort is exposed with `aria-sort` and `aria-current`.

## Risks / Trade-offs

- Search and sort run in memory over the user's customers. Fine for the expected size; revisit with pagination if lists grow large.
- Outstanding amount is always 0 until invoices can be issued.
