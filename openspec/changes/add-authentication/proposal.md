## Why

Issue #2 asks for authentication and authorization: users register with an email and password, sign in through one generic login form, and hold a database-backed session. Email and password must be stored encrypted. All six apps need the same sign-in, while each app enforces its own access check. Issue #3 (querying the authentication and session database) is out of scope.

## What Changes

- Add shared package `@invoice-builder/nextjs-auth` (`packages/nextjs/auth`): registration, credential verification, database sessions in MongoDB, generic login and register forms, and a route-guard helper.
- Wire `/login`, `/register`, a guarded `/dashboard` with sign-out into all six apps through that package.
- Protect data at rest: argon2id password hashes, AES-256-GCM encrypted emails with an HMAC-SHA-256 blind index, SHA-256 hashed session tokens.
- Add `.env.example` documenting the required environment variables.
- **BREAKING (scaffold rule):** the foundation requirement that forbids MongoDB and authentication is narrowed; QStash, Go workers, invoice data, and invoice migrations stay out of scope.

## Capabilities

### New Capabilities
- `identity-access`: registration, sign-in, database sessions, sign-out, and per-app route protection.

### Modified Capabilities
- `project-foundation`: the "Out-of-scope runtime integrations" requirement no longer forbids MongoDB and authentication.

## Impact

- New package `packages/nextjs/auth`; new `identity` domain, three routes, and tests in each of the six apps.
- New dependencies: `mongodb`, `@node-rs/argon2`; dev: `mongodb-memory-server`.
- No roles, OAuth, password reset, email verification, MFA, or rate limiting.
