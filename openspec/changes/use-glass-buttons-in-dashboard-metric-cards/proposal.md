## Why

Issue #106 (https://github.com/kyawzawwin88/invoice-builder/issues/106): on the dashboard, New customer and New invoice are plain links in a row under the metric cards. They should be liquid glass Buttons inside the Customers and Invoices cards.

## What Changes

- `MetricCard` (`@invoice-builder/nextjs-app-shell`) takes an optional `action` and renders it as the existing `GlassButton` link inside the card.
- The card becomes a box: the label and count stay one link, and the action is a sibling of that link, so no interactive element nests in another.
- The shared dashboard passes New customer (`/customers/new`) to the Customers card and New invoice (`/invoices/new`) to the Invoices card, and drops the `.ib-quick-actions` row.
- Light and dark themes reuse the existing glass Button styles; no new tokens.

## Capabilities

### Modified Capabilities

- `project-foundation`: dashboard metric cards and quick actions.

## Impact

- `packages/nextjs/app-shell/src` (`metric-card.tsx`, `styles.css`, tests); `packages/nextjs/workspace/src/pages.tsx` and tests. Shared code only; no app-specific branches.
