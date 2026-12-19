## Why

GitHub issue #55 (https://github.com/kyawzawwin88/invoice-builder/issues/55): after sign-in a customer has not chosen which app to use. They should pick an app (for example "Freelancers") first, then see the dashboard, and switch apps later from a header dropdown.

## What Changes

- The user record stores an optional `selectedApp` (an `AppId`). The shared auth service exposes it on `SessionUser` and can update it. An unknown stored value counts as no selection.
- Shared auth adds `selectApp` (server action) and `requireSelectedApp`. The dashboard calls `requireSelectedApp`: a signed-in user without a selection is redirected to `/select-app` before the dashboard renders.
- Shared `SelectAppPage` renders the catalogue apps; choosing one stores the selection and redirects to that app's `/dashboard`. Every app adds a thin `/select-app` route.
- The shell header shows an app dropdown (current app plus the others) on authenticated pages. Picking an app runs `selectApp`, which stores the selection and redirects to the destination app's `/dashboard`, where that app applies its own session check.
- No invoice migration, plan gating, new apps, or redesign of existing pages.

## Impact

- Capabilities: `identity-access` (ADDED), `project-foundation` (ADDED). Affected code: `packages/nextjs/auth`, `packages/nextjs/app-shell`, `packages/nextjs/workspace`, and a `select-app` route in each of the six apps.
- Reuses `add-authentication`, `fix-auth-login-gate`, `make-dashboard-default-route`, and `scope-customers-to-workspace`.
