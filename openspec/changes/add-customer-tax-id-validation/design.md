## Context

The customer form has free-text `country` and `taxId` fields. The service validates and saves them with no check.

## Decisions

- `tax-id.ts` owns the rules: `createTaxIdChecker({ fetcher, now, timeoutMs })` returns a `TaxIdChecker` that never throws. `tax-id-status.tsx` holds the status type, labels and display, free of Zod so the client form bundle stays small.
- The service takes the checker as an optional fourth argument that defaults to a checker that never checks, so existing callers and tests never touch the network. The runtime passes the real checker.
- The check runs before a quota slot is taken, so a slow service never holds one.
- VIES reports a member-state outage as `valid: false` with a `userError` such as `MS_UNAVAILABLE`. Only a missing `userError`, `INVALID` or `INVALID_INPUT` maps to `invalid`; every other value, any HTTP error, malformed body, timeout or network failure maps to `unverified`.
- Greece is `EL` in VIES; `GR` and `EL` prefixes are stripped from the entered number, as is the matching prefix of any other member state.
- Payloads: `viesRequestSchema` and `viesResponseSchema` (loose, so extra VIES fields are kept) are exported from `tax-id.ts`.
