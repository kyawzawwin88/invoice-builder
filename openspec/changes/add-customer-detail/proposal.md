## Why

Issue #9 (https://github.com/kyawzawwin88/invoice-builder/issues/9) asks for a customer page that answers "who owes me money": the customer's saved details, their invoices with status, and the total outstanding and overdue amounts. Today the customer list (#8) only links to the edit form.

## What Changes

- Add a read-only customer detail page at `/customers/[id]` in each of the six apps.
- Show the customer's saved details, an "Edit" link to `/customers/[id]/edit`, the customer's invoices with a status badge, and total outstanding and overdue amounts.
- Link each customer row in `/customers` to the detail page.
- Add an invoice status-to-tone mapping that follows the DESIGN.md status colors and a shared status badge style.

## Capabilities

### New Capabilities
- `customer-detail`: owner-scoped customer detail page with invoice list and balances.

### Modified Capabilities
None.

## Impact

- New customer detail view and route in each of the six apps, an owner-scoped "invoices for customer" read in the invoice domain, and tests at 100% coverage.
- New status badge classes in `packages/nextjs/app-shell/src/styles.css`.
- No new dependencies.
- Assumptions: invoices currently have only the `draft` status and no amounts or due dates, so outstanding and overdue totals are computed from issued unpaid invoices and are 0 until issuing exists, consistent with the #8 list. Draft uses a neutral badge because DESIGN.md defines no color for drafts.
- Out of scope: archive (#10), duplicate warnings (#11), workspace scoping (#12), issuing invoices, payments, invoice amounts, app navigation (#42).
