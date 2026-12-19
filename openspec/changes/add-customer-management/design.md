## Context

Each of the six apps owns its invoice data. A customer is app data, so each app gets its own `customer` domain and its own MongoDB database. Sign-in comes from `@invoice-builder/nextjs-auth`; `requireSession()` is the only "signed-in" check.

## Goals / Non-Goals

**Goals:** create and edit a customer with the six fields; persist and show saved values after reload; keep rules and data access inside the app.

**Non-Goals:** list, search, detail page, archive, duplicate warnings, workspace scoping, cross-border tax ID validation, import/export, notes, tags, contacts.

## Decisions

1. **A1. All six apps, no shared customer code.** Each app has `src/domains/customer/` with `validation.ts`, `store.ts`, `runtime.ts`, `service.ts`, `actions.ts`, and `form.tsx`. The copies are identical by design: the architecture rules forbid sharing across apps, and customer rules are not a cross-cutting foundation.
2. **A2. Ownership.** Each customer stores `ownerId`, the session `userId` of its creator. Reads and updates filter on `_id` and `ownerId` together, so another user's customer is indistinguishable from a missing one and the edit route returns 404. Workspace scoping is issue #12.
3. **A3. Field rules**, enforced in the service so every caller is covered. Values are trimmed. `name` required, at most 200 characters. `billingEmail` required, valid address, at most 254 characters. `billingAddress`: `line1` required, `line2`, `city`, `region`, `postalCode` optional, `country` required, each at most 200 characters. `taxId` optional free text, at most 50 characters. `defaultCurrency` one of a fixed ISO 4217 list. `defaultPaymentTerms` a whole number of days net from 0 to 365, default 30.
4. **A4. Minimal navigation.** A "New customer" link on the dashboard, `/customers/new`, and `/customers/[id]/edit`. After a create the user lands on the edit page of the new customer, which shows the saved values; this also proves persistence after reload.
5. **A5. Data protection and logging.** No encryption beyond what MongoDB and the infrastructure provide. Customer field values are never logged.
6. **Data isolation.** The app's MongoDB database is `<MONGODB_DB or invoice_builder>_<app id>` with collection `customers`, so one app cannot read or write another app's customers. The client is created lazily and shared per process, like the auth package, so builds need no environment variables.
7. **Validation errors** are returned per field and the entered values are kept in the form (DESIGN.md). Errors are announced with `role="alert"` and linked with `aria-describedby`.
8. **Updates** use `$set` of the validated fields plus `updatedAt`; `createdAt` and `ownerId` never change.
9. **Domain independence.** The customer domain reaches sign-in through `createAuth()` from `@invoice-builder/nextjs-auth`, never through another domain; an ArchUnitTS rule (`domainImports`) fails the build when a domain imports another domain.
10. **Form reset.** React 19 resets an uncontrolled form after its action. The field group is keyed on the returned values so the reset lands on the saved values; a save-twice test covers it.
11. **Dependencies.** `mongodb` ^7.8.0 and `mongodb-memory-server` ^12.1.0 (no 6.x driver remains); the test mongod is pinned to 7.0.48 in each `package.json`.

## Risks / Trade-offs

- Six copies of the domain code can drift. Accepted: the boundary rules require it; tests in each app keep each copy at 100% coverage.
- Without workspace scoping (#12), customers are per user, not per team.
- Tax ID is unvalidated free text until issue #23.
