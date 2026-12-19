## Why

GitHub issue #27 (https://github.com/kyawzawwin88/invoice-builder/issues/27): the apps fail with `Missing required environment variable AUTH_EMAIL_ENCRYPTION_KEY`. Developers fill in a `.env` at the repository root, as `.env.example` suggests, but each Next.js app loads environment files only from its own `apps/<app>/` directory, so the auth configuration never sees the values.

## What Changes

- Every app loads the repository-root `.env` files (`.env`, `.env.local`, and the `NODE_ENV`-specific variants) in addition to its own, so one shared `.env` configures all six apps for `dev`, `build`, and `start`.
- Values set in the process environment or in an app's own `.env*` files keep precedence over the root files.
- Update the README so setup says to copy `.env.example` to `.env` at the repository root.
- No change to the required variables, their validation, or the error raised when one is missing.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `identity-access`: adds the shared root environment file requirement (the base capability is still in the unarchived `add-authentication` change, so this is an ADDED requirement).
