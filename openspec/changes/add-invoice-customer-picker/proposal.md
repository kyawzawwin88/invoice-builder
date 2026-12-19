## Why

Issue #7: a user building an invoice must be able to pick one of their existing customers, or add one without leaving the editor, and have the customer's defaults copied onto the invoice. No invoice editor exists yet, so this change adds a minimal draft-invoice editor to each app.

## What Changes

- Add an `invoice` domain to each of the six apps: validation, a MongoDB store, a service that enforces ownership, server actions, and a draft-invoice editor holding the selected customer, currency, payment terms, and billing address.
- Add routes `/invoices/new` and `/invoices/[id]/edit`, guarded through `@invoice-builder/nextjs-auth`, and a "New invoice" link on each dashboard.
- Extend the `customer` domain with a `list` service call, an in-place `addCustomerInline` action that reuses the existing validation, and an `onCreated` callback on the customer form.
- Compose the two domains in the route layer (`src/app/invoices/invoice-editor.tsx`), because a domain never imports another domain.
- Store drafts in the app's own MongoDB database (`<MONGODB_DB>_<app>`, collection `invoices`). The collection is new; no existing data changes.

## Capabilities

### New Capabilities
- `invoice`: draft invoice editing, customer picking, inline customer add, and copying customer defaults.

### Modified Capabilities
- `customer`: adds listing a user's customers and creating one in place.

## Impact

- New `src/domains/invoice/*` and routes in each of the six apps, with tests; small additions to `src/domains/customer/*`.
- Prefilled values are copied onto the invoice and stay editable; later customer edits do not change existing drafts.
- Out of scope: line items, totals, numbering, sending, PDF, payments; archived-customer filtering (#10); workspace scoping (#12); other open issues (#8–#25).
