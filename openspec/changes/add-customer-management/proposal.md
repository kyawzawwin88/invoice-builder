## Why

Issue #6 asks that a signed-in user can create and edit a customer in each Invoice Builder app. A customer carries the billing details later invoices will reuse: name, billing email, billing address, tax ID, default currency, and default payment terms. Customer rules and data access must stay inside each app's own `customer` domain, and customer records must live only in the owning app's own data.

## What Changes

- Add a `customer` domain to each of the six apps: validation rules, a MongoDB store, a service that enforces ownership, server actions, and a generic customer form.
- Add routes `/customers/new` and `/customers/[id]/edit` to each app, both guarded through `@invoice-builder/nextjs-auth`, and a "New customer" link on each dashboard.
- Store customers in a MongoDB database owned by the app (`<MONGODB_DB>_<app>`), never in shared or another app's data.
- No new shared package: customer rules are not cross-cutting, so each app carries its own copy.

## Capabilities

### New Capabilities
- `customer`: creating and editing a customer, field rules, ownership, and per-app data isolation.

### Modified Capabilities
- None.

## Impact

- New `src/domains/customer/*` and two routes in each of the six apps, with tests.
- New app dependency: `mongodb` (dev: `mongodb-memory-server`).
- Out of scope: customer list and search (#8), detail page (#9), archive (#10), duplicate warnings (#11), workspace scoping (#12), cross-border tax ID validation (#23), import/export, notes, tags, and contacts.
