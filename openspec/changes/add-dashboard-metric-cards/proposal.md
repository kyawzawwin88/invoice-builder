## Why

GitHub issue #87 (https://github.com/kyawzawwin88/invoice-builder/issues/87): the dashboard shows plain links. It should look like a dashboard: boxes (cards) that link to each area and show a metric such as the total number of customers or invoices.

## What Changes

- Add a reusable `MetricCard` to `@invoice-builder/nextjs-app-shell` (one link; accessible name is the label followed by the count; DESIGN.md tokens, light and dark).
- The shared `DashboardPage` replaces the plain Customers link with a **Customers** card (the user's active customer count, links to `/customers`) and adds an **Invoices** card (the user's invoice count, all statuses, links to `/invoices/new`). **New customer** and **New invoice** stay as quick actions.
- Add `CustomerService.countActive(ownerId)` and `InvoiceService.count(ownerId)`; both are scoped to the signed-in user. The workspace page composes them; the domains do not import each other.
- Decision: no invoice list route exists in any app (only `invoices/[id]` and `invoices/new`), so the Invoices card links to `/invoices/new`.
- Decision: "total customers" counts active (non-archived) customers, matching the default `/customers` list and the plan limit. Out of scope: charts, revenue or payment metrics, per-app dashboards, navigation changes.

## Impact

- Capability: `project-foundation` (ADDED requirement). Code: `packages/nextjs/app-shell` (card, styles), `packages/nextjs/workspace` (dashboard page), `packages/nextjs/customer` and `packages/nextjs/invoice` (count methods) and tests. All six apps pick it up through the shared page.
