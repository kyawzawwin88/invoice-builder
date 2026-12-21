## Why

Edit opened a separate page that repeated the Recurring Invoice, Notes, Tags and Payment behaviour tabs of the customer page. The user lost their place to change one field.

## What Changes

- **Edit** opens a drawer over the customer page with only the customer's own fields.
- Saving updates the page behind the drawer, closes it and confirms.
- `/customers/[id]/edit` opens the customer page with the drawer open.
- A new customer opens on their detail page instead of the edit page.

## Impact

- `packages/nextjs/customer`, `packages/nextjs/workspace`, `packages/nextjs/app-shell`; all six apps.
- The tabbed variant of the customer form is removed. No stored data changes.
