## Why

Issue #193 asks that B2B service agencies capture project milestones and their billable amounts. The B2B services app keeps contracts and projects on a customer, but has no place for a milestone.

## What Changes

- Add a `milestone` record kind to the B2B services app. A milestone has a name, a project, a billable amount and a status.
- Users add, view, edit and remove milestones on the customer page, in the existing customer records UI.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `customer-records`: adds milestones on a B2B services customer.

## Impact

- `apps/b2b-services`: the milestone definition and the app's list of record kinds in `src/domains/milestone-billing/`, passed in `src/app/workspace.ts` and `src/app/actions.ts`.
- Shared packages and the other five apps do not change. The subcontractors app keeps contracts and projects only.
- Stored data: new documents of kind `milestone` in the app's existing `customer_records` collection. No migration, dependencies, events or external calls.

## Assumptions (not stated in the issue)

- D1. A milestone belongs to one of the customer's projects, so the project is required.
- D2. The status is `Pending` or `Approved`, and a new milestone starts as `Pending`. #194 bills approved milestones, so the approval is recorded here. Approving means setting the status, as for timesheets.
- D3. The billable amount follows the shared amount rule: digits with at most 2 decimals. It has no currency of its own, like the contract value and the placement rate.
- D4. Removing a project keeps its milestones and clears their project, as the records engine does for every reference. The user must choose a project at the next edit.

Out of scope: draft invoice lines from milestones (#194), billed and unbilled tracking (#195), due dates, and multi-step approval.
