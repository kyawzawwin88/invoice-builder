## Why

GitHub issue #42 (https://github.com/kyawzawwin88/invoice-builder/issues/42): signed-in users have no persistent way to move between an app's Customer and Invoice pages or to log out. Navigation exists only as ad hoc links on the dashboard page.

## What Changes

- Add a shared `SideNav` component to `@invoice-builder/nextjs-app-shell`. It renders a labelled `<nav>` landmark with Customer and Invoice links and a Logout button. The active item has `aria-current="page"`.
- `AppShell` takes an optional `sideNav` slot and lays it out as a left column on wide screens, stacked above the content on small screens.
- Authenticated workspace pages (`createWorkspacePages`) pass `SideNav` with the app's existing `signOut` action. Login, register, and the public entry page do not, so their layout is unchanged.
- Customer targets `/customers`; Invoice targets `/invoices/new`, the only existing invoice entry route. All six apps share these routes. No Dashboard item (issue #47) and no new invoice features.
- The dashboard's inline Sign out button is removed; Logout in the nav replaces it.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell` (component, styles, tests), `packages/nextjs/workspace/src/pages.tsx` and its tests. App code is unchanged because every app composes the shared workspace pages.
