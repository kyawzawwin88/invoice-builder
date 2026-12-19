## Why

Issue #12 (https://github.com/kyawzawwin88/invoice-builder/issues/12) asks that customer data stay private: users will not trust the product otherwise. Scoping already exists in code (`ownerId` filter on every customer query, one MongoDB database per app, `requireSession()` on every customer page and action). It is not yet specified, and the tests do not prove the cross-workspace and cross-app cases end to end.

## What Changes

- Specify that every customer read and write is scoped to the signed-in workspace and the owning app.
- Specify that unauthenticated requests are rejected on the server before any customer data is read or written.
- Specify that another workspace's customer id is indistinguishable from a missing id (not found, never a forbidden response).
- Add automated tests that prove cross-workspace reads, updates, archive, unarchive, delete, list and cross-app reads are denied with no mutation, and that every customer action rejects an unauthenticated request.

## Capabilities

### New Capabilities

- `customer-workspace-scope`: workspace and app scoping, authentication, and non-disclosure for customers.

### Modified Capabilities

None. No behaviour changes; the audit found no unscoped customer path.

## Impact

- Tests only: `packages/nextjs/customer/src/scoping.test.ts` and an added case in `packages/nextjs/customer/src/actions.test.ts`.
- No production code, schema, shared package boundary, or cross-app communication changes. No migration.

## Assumptions

- A1: "Workspace" is the signed-in user's `ownerId` (the session `userId` from the shared auth package), the tenant concept introduced by #6.
- A2: "Owning app" is the app id that selects the app's own MongoDB database (`customerDbName(appId)`). Customer documents carry no separate app field, so app scoping is by database, not by a query filter.
- A3: Not-found is the single response for missing and foreign ids, rendered by the route as HTTP 404.
