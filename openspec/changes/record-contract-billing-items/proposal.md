## Why

Issue #196 asks that subcontractors capture contract amounts and progress by billing item. The subcontractors app keeps contracts with one total value on a customer, but has no place for the items of a contract or for how far each one has progressed.

## What Changes

- Add a `billing-item` record kind to the subcontractors app. A billing item has a name, a contract, a contract amount and a progress percentage.
- Users add, view, edit and remove billing items on the customer page, in the existing customer records UI.
- Add a `percent` field type to the shared records engine: a number from 0 to 100 with at most 2 decimals.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `customer-records`: adds billing items on a subcontractors customer.

## Impact

- `apps/subcontractors`: the billing item definition and the app's list of record kinds in `src/domains/progress-billing/`, passed in `src/app/workspace.ts` and `src/app/actions.ts`.
- `packages/nextjs/customer-records`: the generic `percent` field type in the definition, validation and form. No existing record kind uses it, so the other five apps behave as before.
- Stored data: new documents of kind `billing-item` in the app's existing `customer_records` collection. No migration, dependencies, events or external calls.

## Assumptions (not stated in the issue)

- D1. A billing item belongs to one of the customer's contracts, so the contract is required.
- D2. Progress is the cumulative percentage complete to date, from 0 to 100. #197 calculates claims from cumulative progress. A percentage has a fixed upper limit, so progress above the contract amount cannot be entered.
- D3. The contract amount follows the shared amount rule: digits with at most 2 decimals. It has no currency of its own, like the contract value.
- D4. The amounts of a contract's items are not required to add up to the contract value, because items are entered one at a time.
- D5. Removing a contract keeps its billing items and clears their contract, as the records engine does for every reference. The user must choose a contract at the next edit.

Out of scope: claim calculation, prior billing and retainage (#197), invoices from claims (#198), progress history, and variations.
