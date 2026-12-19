## Why

Issue #8 asks that a signed-in user of each Invoice Builder app can open a list of their customers, search it by name or email, and sort it by name, outstanding amount, and last invoice. Without a list a user can only reach a customer by remembering its edit URL.

## What Changes

- Add a `/customers` route to each of the six apps, guarded by `auth.requireSession()` and scoped to the signed-in user's customers in that app.
- Add pure list logic to each app's `customer` domain: query parsing, search, sort, and row building from plain inputs.
- Add an owner-scoped read to each app's `invoice` domain that returns the creation date of the most recent invoice per customer.
- Compose both reads in the `/customers` page, so no domain imports another domain.
- Add a "Customers" link on each dashboard and responsive list styles to the shared app shell stylesheet.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `customer`: adds the customer list, search, sort, and its empty and no-results states.

## Impact

- New `src/domains/customer/list.ts` and `list-view.tsx`, a `listSummaries` service read, a `lastInvoiceDates` read in the invoice domain, and `src/app/customers/page.tsx` in each of the six apps, with tests.
- New list classes in `packages/nextjs/app-shell/src/styles.css`.
- No new dependencies.
- Out of scope: customer detail page (#9), archive (#10), duplicate warnings (#11), workspace scoping (#12), import/export, notes, tags, issuing invoices, payments, invoice totals.
