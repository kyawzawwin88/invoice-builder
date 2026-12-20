## Why

Issue #23 asks that a customer's tax ID is validated when the customer is from the EU or Australia, so invoices carry a checked ID. The customer must show a validation status and when it was last checked, and a validation service outage must not stop the customer being saved.

## What Changes

- EU VAT numbers are checked against VIES through its public REST endpoint, from server code only, with a timeout.
- Australian ABNs are checked locally with the official checksum (11 digits, weighted modulus 89). There is no ABR lookup.
- A saved status (`valid`, `invalid`, `unverified`, `not_checked`) and the last-checked time are stored on the customer and shown on the customer detail and edit pages.
- VIES request and response payloads are Zod schemas, exported for the Contract validation.

Decisions:

- A1. Scope is EU VAT (VIES) and Australian ABN only. Other tax IDs keep the free-text behaviour (at most 50 characters) with status `not_checked`.
- A2. VIES is called through an injectable fetcher with a timeout, following the `Fetcher` pattern of `sync-providers.ts`. Unit tests never use the network.
- A3. ABNs are validated locally; no ABR lookup.
- A4. Statuses: `valid`, `invalid`, `unverified` (service unavailable, timeout or error), `not_checked`. Status and last-checked time are persisted on the customer record.
- A5. An `invalid` result does not block saving. The customer is saved with status `invalid` shown.
- A6. Shared code stays in `packages/nextjs/customer`, with no app-specific branches.
- The country field is free text, so the country name or code selects the rule: Australia (`Australia`, `AU`) uses the ABN check; the 27 EU member states, by name or VIES code, use VIES; any other country is `not_checked`.
- A check runs on create, and on update only when the tax ID or country changed or the last check was `unverified`. Customers saved earlier, and imported or synced customers, read as `not_checked`.

Out of scope: blocking saves on `invalid`, ABR lookup, non-EU/AU tax IDs, a manual re-check button, background re-validation, UK or Northern Ireland (`XI`) numbers.

## Impact

- Capability `customer`: new requirements (see the spec delta).
- No new dependency (`zod` is already used by the customer package) and no new environment variable.
- New outbound call to `https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number`.
