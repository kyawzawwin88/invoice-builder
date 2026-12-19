## Context

Six Next.js apps share one identity. Apps never import each other; shared code lives in `packages/nextjs`. Next.js 16 server actions provide a built-in origin check for POST requests.

## Goals / Non-Goals

**Goals:** register, sign in, sign out, database sessions, one guarded page per app, encrypted email and password at rest.

**Non-Goals:** OAuth, password reset, email verification, MFA, roles, rate limiting, and querying the auth database (issue #3).

## Decisions

1. **Password: argon2id** through `@node-rs/argon2` (prebuilt native binaries, so no install script runs and the pnpm/turbo/arch/test toolchain is unaffected; the `argon2` package needs a node-gyp build step). Library default parameters, random salt per hash. The hash is one-way; plaintext is never stored or logged.
2. **Email: AES-256-GCM at rest plus HMAC-SHA-256 blind index.** The email is normalized (trim, lowercase). `emailCipher` is `base64(iv || tag || ciphertext)` with a random 12-byte IV and a 32-byte key from `AUTH_EMAIL_ENCRYPTION_KEY`. `emailIndex` is the hex HMAC-SHA-256 keyed by `AUTH_EMAIL_HMAC_KEY` (at least 32 bytes) and carries a unique index. No plaintext email is stored. Lookup uses the index; display decrypts.
3. **Sessions: opaque token, hashed in MongoDB.** 32 CSPRNG bytes, base64url, sent in cookie `ib_session` (HttpOnly, SameSite=Lax, `Secure` when `NODE_ENV=production`, path `/`, expires with the session). Only the SHA-256 hash is stored in `sessions` with `userId`, `createdAt`, `expiresAt`. A TTL index on `expiresAt` removes expired rows; validation also checks `expiresAt`. Lifetime is fixed at 7 days. Sign-out deletes the row and the cookie.
4. **Shared sign-in across apps.** Cookies are host-scoped, not port-scoped, so on one host every app receives the same `ib_session` cookie and validates it against the shared database. Each app applies its own check by calling `requireSession()` in its own routes. Authorization in this slice is "valid session required"; there are no roles.
5. **Login errors.** Wrong password, unknown email, and malformed input all return `Invalid email or password`, and no session is created. When the email is unknown, a decoy argon2 hash is verified so both failures cost similar time.
6. **Registration errors.** A duplicate normalized email returns `An account with this email already exists`. The duplicate is detected by the unique index (MongoDB error 11000), so concurrent registrations cannot both succeed. This reveals that an email is registered; accepted because there is no email verification in this slice.
7. **Validation at the trust boundary** (service layer, so every caller is covered): email format and length at most 254, password length 8 to 128.
8. **CSRF.** Forms post to Next.js server actions (origin check) and the cookie is SameSite=Lax.
9. **Package layout.** `@invoice-builder/nextjs-auth` exposes the server API from `.` (`createAuth`) and client form components from `./forms`, so the MongoDB driver never enters a client bundle. The MongoDB client is created lazily on first request and shared per process, so builds need no environment variables.
10. **Apps.** Each app gets `src/domains/identity/{auth,actions}.ts` and routes `/login`, `/register`, `/dashboard`. Registration redirects to `/login`; sign-in redirects to `/dashboard`; sign-out redirects to `/login`.
11. **Tests.** The package tests use `mongodb-memory-server`. Offline machines can set `MONGOMS_VERSION` (to a cached version) or `MONGOMS_SYSTEM_BINARY`.
12. **Configuration.** `MONGODB_URI`, `MONGODB_DB` (default `invoice_builder`), `AUTH_EMAIL_ENCRYPTION_KEY`, `AUTH_EMAIL_HMAC_KEY`, documented in `.env.example`. No secrets are committed.

## Risks / Trade-offs

- Losing or rotating `AUTH_EMAIL_ENCRYPTION_KEY` or `AUTH_EMAIL_HMAC_KEY` locks users out of their accounts; key rotation is out of scope.
- No rate limiting, so password guessing is limited only by argon2 cost.
- Shared cookie assumes all apps run on one host (or a shared parent domain in deployment).
