## Why

Issue #203 (https://github.com/kyawzawwin88/invoice-builder/issues/203) asks to move the theme toolbar to the bottom of the left nav, before Logout.

## What Changes

- The shared `ThemeToggle` leaves the top block of the nav and renders at the bottom of the nav column, directly above Logout. `SideNav` renders it before the Logout form.
- Without a side nav (sign-in, app selection) `AppShell` renders it as the last item of the nav column.
- The decorative separator under the app switcher is removed, so no orphan separator remains.
- Toggle behaviour is unchanged. Update `DESIGN.md`.

## Capabilities

### Modified Capabilities

- `app-shell-theme-toggle`: placement of the theme toggle in the left nav.

## Impact

- `packages/nextjs/app-shell/src` (`app-shell.tsx`, `side-nav.tsx`, `styles/shell-layout.css`, `styles/detail-nav.css`, tests); `DESIGN.md`. Shared by all six apps; no app-specific code.
