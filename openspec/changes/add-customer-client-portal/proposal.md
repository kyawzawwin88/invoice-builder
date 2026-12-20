## Why

Issue #24 (https://github.com/kyawzawwin88/invoice-builder/issues/24) asks for a client portal: a workspace user sends one of their customers a secure login link, and the customer then views their invoices and statements and pays an open invoice without an account.

## What Changes

- Add the shared package `packages/nextjs/client-portal`: link and session store, service, portal page, workspace panel, login route.
- A workspace user can send a portal login link from the customer page `/customers/[id]`; it is emailed through the existing notifier (Mailpit locally, nothing is delivered). The user can list and revoke the customer's links.
- The link carries a random token (32 bytes); only its SHA-256 hash is stored. Links expire after 7 days and can be revoked.
- Opening a valid link starts a portal session (own cookie, 24 hours at most, never longer than the link) scoped to one customer in one workspace and one app. The portal shows the customer's issued invoices and their open-invoice statement.
- The customer can pay an open invoice. Payment reuses `packages/nextjs/payments` and its provider port (no new provider): a new `payInvoice` operation charges a provider token once, idempotently, then the invoice is marked paid.
- Every portal read and the pay action take the workspace and customer from the server-side session, never from the request.
- The shared login gate lets `/portal` through; portal routes authorize themselves. A portal session never grants workspace-user access.

## Capabilities

### New Capabilities

- `customer-client-portal`: portal links, sessions, read scoping, payment, expiry and revocation.

### Modified Capabilities

None.

## Impact

- New: `packages/nextjs/client-portal`.
- Changed: `packages/nextjs/payments` (`payInvoice`), `packages/nextjs/auth` (login gate exemption for `/portal`), `packages/nextjs/workspace` (service wiring, customer page panel, portal pages/routes/actions), the six apps' route and action files, `.env.example`.
- No new provider, no cross-app imports, no cross-app communication.

## Assumptions

- A1: "Workspace" is the signed-in user's `ownerId`; "app" is selected by the app's own database, as in `scope-customers-to-workspace`.
- A2: Link lifetime is a fixed 7 days; the codebase has no config pattern for it. The portal session lasts 24 hours at most and never outlives its link.
- A3: A link is reusable until it expires or is revoked (mail scanners prefetch links, so single use would lock customers out). Revoking a link also ends the sessions it started.
- A4: The link is emailed to the customer's primary recipient (`to` contact), else the billing email, as the statement email does. A customer without an email cannot be sent a link.
- A5: The link base URL comes from `PORTAL_BASE_URL_<APP_ID>` or `PORTAL_BASE_URL`, like the statement callback URL; the request host is never trusted for an emailed link.
- A6: "Statements" in the portal is the open-invoice statement computed from the customer's invoices (same content as the generated statement), not the stored PDFs. Drafts are never shown to the customer.
- A7: Invoices carry no amounts until issuing exists (`amount` is 0), so paying is refused with a clear message until then; the pay path is implemented and tested against invoices that have an amount.
- A8: The payment form takes a provider setup token (the local provider issues one in development); no card details pass through the system. Each token is one attempt (`invoiceId:portal:<token>`), so a declined card can be retried with a new token while a replayed token never charges twice. Two concurrent payments with different tokens could both charge; the paid check before charging narrows but does not remove that window.
- A9: Portal payment does not save the method or change autopay.
- A10: Out of scope: CRM features, self-registration, new payment providers, tax, banking.
