## Why

GitHub issue #47 (https://github.com/kyawzawwin88/invoice-builder/issues/47): `/dashboard` should be the default route in all six apps. Signed-in users opening an app at `/` currently see a placeholder entry page instead of the dashboard.

## What Changes

- The shared auth proxy (`@invoice-builder/nextjs-auth/proxy`) redirects a signed-in `GET /` to `HOME_PATH` (`/dashboard`). Signed-out `/` still redirects to `/login`. Because the proxy covers every request to `/`, the six `apps/*/src/app/page.tsx` entry pages were unreachable and are removed, along with the unused `EntryContent` components. Each `entry` module keeps its `app` export.
- App switcher links keep pointing at the app root; `/` now lands on the dashboard.
- No change to dashboard content, navigation items, login/registration redirects, or other routes.

## Impact

- Capability: `project-foundation` (ADDED requirement). Affected code: `packages/nextjs/auth/src/proxy.ts` and tests; six apps' root page, entry modules and tests.
