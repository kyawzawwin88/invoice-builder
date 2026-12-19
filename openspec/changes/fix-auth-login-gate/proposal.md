## Why

GitHub issue #31 (https://github.com/kyawzawwin88/invoice-builder/issues/31): login and register are platform foundational (Identity & Access) and must be shared across all six apps as single sign-on, so one registered user can use every app. Today only `/dashboard` calls `requireSession`; the app entry page `/` and other app routes (for example the customer pages) render without a session, so the login form is not shown first to a signed-out user. Each app also hand-assembles its own login and register pages.

## What Changes

- Every app route except `/login` and `/register` requires a valid session; a signed-out request is redirected to `/login` before any app content renders. The gate lives in the shared package `@invoice-builder/nextjs-auth` and each app only wires it in.
- The login and register pages (page composition, form wiring, and post-auth redirects) come from the shared package; app files stay thin wrappers that supply only app identity such as the app name.
- A signed-in user who opens `/login` or `/register` is sent to the app home instead of seeing the form again.
- Single sign-on: an account registered through any app signs in to every app, and a session created in one app is accepted by the other apps, because all apps share one user and session store and one session cookie.
- No roles, OAuth, password reset, email verification, MFA, or rate limiting.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `identity-access`: adds the app-wide login gate, shared auth pages, and cross-app single sign-on requirements (the base capability is still in the unarchived `add-authentication` change, so these are ADDED requirements).

## Impact

- `packages/nextjs/auth` gains the route gate and shared page components; all six apps under `apps/` wire them in and drop duplicated page logic.
- Unit tests stay at 100% coverage; ArchUnitTS boundaries unchanged (apps import only the shared Next.js package).
