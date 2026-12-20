## Why

Issue #21 (https://github.com/kyawzawwin88/invoice-builder/issues/21) asks that a customer can save a payment method through a payment provider and that their recurring invoices are then charged automatically. Today there is no payment provider and no recurring invoice beyond a stub entry in the freelancers app.

## What Changes

- Add `packages/nextjs/payments`: a payment provider port with a deterministic local adapter, the saved-method and consent store, the idempotent charge service, server actions and an autopay section.
- Add in-app notifications to `packages/nextjs/notification` (`./in-app`): an owner-scoped, idempotent notice store used for failed-charge notices.
- Compose the autopay section into the shared customer detail page through `packages/nextjs/workspace`; an app opts in by passing its own autopay actions.
- Add the smallest recurring invoice to the freelancers `recurring-invoicing` domain: a schedule (customer, amount, interval, next due date) and a run that charges what is due for customers with autopay on.
- Excluded: banking services, raw card data storage, accounting or ledger, a full recurring billing feature, and a real provider adapter.

## Impact

- Affected code: `packages/nextjs/payments` (new), `packages/nextjs/notification`, `packages/nextjs/workspace`, `apps/freelancers`.
- Only the freelancers app opts in; the other five apps show no autopay section.
- No cross-app or worker boundary is crossed, so no QStash event is added; the run is a route inside the app.
