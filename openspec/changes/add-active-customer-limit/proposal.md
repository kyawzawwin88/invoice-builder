## Why

Issue #18 (https://github.com/kyawzawwin88/invoice-builder/issues/18) asks that each workspace's plan cap the number of active customers it can hold, so plans can be tiered. Today nothing limits customers and no plan concept exists.

## What Changes

- Add a plan identifier to the workspace, with a default plan for every existing and new workspace (no stored value means the default plan).
- Add one shared plan configuration that maps each plan to an active customer limit; `null` means unlimited.
- Enforce the limit on the server in the shared customer service when a customer is created (manual, inline, and CSV import) and when an archived customer is unarchived. Only non-archived customers count.
- Return a typed limit result from the service. The create form and the customer detail page show an accessible upgrade prompt through shared code, so all six apps get it.
- Customers over the limit stay listable, viewable, editable and archivable.

## Capabilities

### New Capabilities

- `customer-plan-limit`: plan-based cap on active customers, its enforcement, and the upgrade prompt.

### Modified Capabilities

None.

## Impact

- `packages/nextjs/customer`: new `plan.ts`; service, store, actions, create form, detail view and import view change.
- `packages/nextjs/workspace`: detail page passes the limit notice to the detail view.
- MongoDB: optional `workspaces` collection (`{ ownerId, plan }`) and `customer_active_counts` collection (`{ _id: ownerId, active }`) per app database. A missing plan document means the default plan and a missing counter is built from the existing customers on first use, so no migration is needed.
- No cross-app import, QStash event, or network payload changes.

## Assumptions

- A1: "Workspace" is the signed-in user's `ownerId`, as in `scope-customers-to-workspace`.
- A2: Default plans in `plan.ts`: `free` (default) 25 active customers, `pro` 250, `unlimited` no limit.
- A3: There is no upgrade page, billing or plan purchase flow; the prompt is text only. Plans are changed in data only.
- A4: Unarchiving an already active customer succeeds and is not counted.
- A5: Admission is one atomic conditional update on a per-workspace counter (see `design.md`), not a lock: create, CSV import and unarchive take the slots they need before writing, and a request that stalls or crashes cannot let another one pass the limit. Plan ids are looked up as own properties, so a stored id such as `constructor` reads as the default plan.
