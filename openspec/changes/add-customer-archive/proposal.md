## Why

Issue #10 (https://github.com/kyawzawwin88/invoice-builder/issues/10) asks users to retire customers without losing invoice history. Archiving keeps records intact and avoids support tickets from accidental deletes.

## What Changes

- Add an `archived` state to customers in each of the six apps, with archive and unarchive actions on the customer detail page.
- Hide archived customers from the invoice editor's customer picker and from the `/customers` list by default.
- Add a "Show archived" option to `/customers` so a user can view archived customers, each marked "Archived".
- Add a guarded hard delete: it succeeds only for a customer with no invoices and is refused, server side, when invoices exist.
- Keep existing invoices for an archived customer unchanged and viewable.

## Capabilities

### New Capabilities

- `customer-archive`: archive, unarchive, archived filtering, and guarded delete of customers.

### Modified Capabilities

None. Existing list, picker, and detail behaviour gains archived filtering only.

## Impact

- Per-app `src/domains/customer` (store, service, actions, list, detail view) and `src/app/customers` routes in all six apps.
- Per-app invoice editor picker filters out archived customers. The invoice domain does not import the customer domain.
- MongoDB `customers` documents gain an optional `archivedAt` field. Missing means active, so no migration is needed.
- No shared package, cross-app import, or cross-app communication changes.

## Assumptions

- A1: Archive state is an `archivedAt` timestamp. Unarchive clears it.
- A2: Hard delete is offered only for customers with no invoices in that app. This is the smallest testable reading of "No hard delete when invoices exist".
- A3: A draft invoice already linked to an archived customer keeps that customer selected and viewable. Archived customers are hidden only from new selections in the picker.
- A4: The "Show archived" choice is a URL query parameter on `/customers` (`archived=1`), composed with the existing search and sort parameters.
