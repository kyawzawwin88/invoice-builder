## Why

Issue #22 asks that a signed-in user in any Invoice Builder app can connect a Xero, QuickBooks Online, or HubSpot account, map external fields to customer fields, and sync customers into that app's own customer data. Sync must be idempotent, conflicts must follow a rule the user can see, and failures must be shown and retryable.

## What Changes

- A "Sync customers" page at `/customers/sync` in each of the six apps: connect or disconnect each provider, edit the field mapping, run **Sync now**, see the last run, its conflicts and its failures, and **Retry**.
- A provider adapter interface with Xero, QuickBooks Online and HubSpot adapters, plus a fake adapter for local runs and tests. Provider payloads are validated with Zod at the trust boundary.
- A callback route at `/customers/sync/callback/[provider]` in each app for the OAuth 2.0 authorization-code flow, protected by a one-time `state`.
- New collections in each app's own database: connections (encrypted tokens and mapping), external links (idempotency key and last synced values), sync runs, and OAuth states.
- Shared code lives in `packages/nextjs/customer` (service, store, providers, views, actions) and `packages/nextjs/workspace` (page, route, wiring). Apps get thin route and action wrappers only.

Out of scope: ledger or accounting sync, invoice or payment sync, two-way CRM sync, pipeline or deal management, scheduled sync, and pushing changes back to a provider.

## Impact

- Capability `customer`: new requirements (see the spec delta).
- New dependency `zod` in `@invoice-builder/nextjs-customer`.
- New environment variables (all optional): `XERO_CLIENT_ID`, `XERO_CLIENT_SECRET`, `QUICKBOOKS_CLIENT_ID`, `QUICKBOOKS_CLIENT_SECRET`, `HUBSPOT_CLIENT_ID`, `HUBSPOT_CLIENT_SECRET`, `CUSTOMER_SYNC_TOKEN_KEY` (base64, 32 bytes), `CUSTOMER_SYNC_FAKE_PROVIDERS` (`1` for local runs).
