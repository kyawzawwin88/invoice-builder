## Why
"Add new customer" sat in its own block below the form, far from the field it helps. The breadcrumb left out Invoice, and the blue button did not match the neutral style of the sign-in pages.

## What Changes
- **Add new customer** is a text link directly under the customer field. It still opens the drawer and selects the new customer.
- **Create draft** and **Save draft** use the neutral button.
- The breadcrumb reads Dashboard / Invoice / New, and Dashboard / Invoice / Edit. Invoice has no link until an invoice list page exists.

## Impact
- Affected specs: invoice
- Affected code: `packages/nextjs/invoice`, `packages/nextjs/app-shell`. All six apps get the change.
