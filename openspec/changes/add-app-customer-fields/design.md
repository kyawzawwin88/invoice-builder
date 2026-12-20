## Decisions

- **Generic engine in one shared package.** Placements, contracts and projects are all "a few typed fields on a customer". A definition (`RecordKind`: name, title, fields) drives validation, storage and the form, so no kind needs its own store or view. The package lists no app names.
- **Contracts and projects are shared, placements are not.** B2B services and subcontractors must not import each other, and both need the same contract and project definitions, so those two definitions live in the shared package and each app lists them in its own `domains/customer/entry.ts`. Placements are used by one app, so the placement definition lives in `apps/recruitment/src/domains/customer/`.
- **Extension point already exists.** The customer page already accepts `customerSections` (used by freelancers). No change to the workspace or customer packages is needed and neither gains an app-specific branch.
- **Fields.** Placement: candidate name, role, start date, optional end date, rate. Contract: title, reference, start date, optional end date, value. Project: name, optional contract, status (Planned, Active, On hold, Completed). Dates are `YYYY-MM-DD`; rate and value are decimals with up to two places, kept as text so nothing is rounded. An end date must not be before the start date.
- **Scope.** Each record has `ownerId` (the signed-in user's workspace), `customerId` and `kind`, in the app's own database (`<MONGODB_DB>_<app>`), collection `customer_records`. Every read and write filters on all three, and a write first checks that the user owns the customer.
- **Contract link.** A project's contract must be one of the same customer's contracts. Removing a contract clears the link on its projects instead of refusing, so a removal never strands data.
- **Failure shape.** A refused save returns one message and the submitted values; it does not change data.
- **Adjusting records.** An edit replaces the values; no reason is recorded because these records feed no invoice or ledger.
- **No migration.** The collection is created on first write; existing customers have no records.
