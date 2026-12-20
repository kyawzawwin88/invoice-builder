## Context

Stores are per app (`<MONGODB_DB>_<app id>`) and keyed by `ownerId`. Domains must not import each other; `packages/nextjs/workspace` composes them. Cross-app and cross-worker traffic goes through QStash; the portal sends no such traffic (email goes through the notifier).

## Decisions

- **Own package, ports in.** `client-portal` takes `loadSubject` (customer name, currency, invoices, recipient; the statement domain's `LoadSubject`), `payInvoice` and `markPaid` as injected ports. The workspace composition layer supplies them from the customer, invoice and payments services, so no domain imports another.
- **Token.** `randomBytes(32)` in base64url. Only `sha256(token)` hex is stored in `portal_links` (unique index). The raw token exists only in the emailed URL.
- **Session.** Opening a link inserts a `portal_sessions` row with its own random token (hash stored), `linkId`, `ownerId`, `customerId`, `expiresAt = min(now + 24h, link.expiresAt)`. Cookie `ib_portal` (httpOnly, sameSite lax, path `/portal`, secure in production), distinct from the workspace cookie `ib_session`. Every request re-checks the session and its link (not revoked, not expired), so revocation takes effect at once.
- **Scoping.** Reads and the pay action resolve `{ownerId, customerId}` from the session only. Invoice ids from the request are matched against that customer's own invoices; a foreign id is "not found".
- **Payment.** `PaymentsService.payInvoice(ownerId, {customerId, invoiceId, amountMinor, currency, setupToken})` validates the token, asks the existing provider port to save a method reference (not stored), and claims the charge key `invoiceId:portal:<token>` in the existing charges collection before charging. It shares the claim/charge/settle code with `charge`.
- **Login gate.** `createAuthProxy` lets `/portal` and `/portal/*` through; each portal route validates its own session.

## Risks / Trade-offs

- Reusable links: anyone with the emailed link can open the portal until expiry or revocation; mitigated by 7-day expiry, revocation and a 32-byte token.
- Recovery: links and sessions are new collections only; no existing data changes. Rolling back removes the routes; the collections can be dropped.
