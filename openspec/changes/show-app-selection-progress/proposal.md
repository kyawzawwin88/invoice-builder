## Why

GitHub issue #288 (https://github.com/kyawzawwin88/invoice-builder/issues/288): after choosing an app on "Choose your app", nothing changes until the dashboard appears, so the user cannot tell whether the click worked. The app selection control also offers the current app as a choice, although choosing it does nothing.

## What Changes

- `AppSelection` shows progress as soon as a tile is activated: the chosen tile shows a spinner and is marked busy, a status message names the app being opened, and every tile is disabled until the submission ends. This also prevents a second submission.
- The option for the current app in `AppSwitcher` is disabled. It stays listed and marked as selected.
- The `selectApp` server action, its `appId` form field, and its redirects are unchanged.

## Assumptions

- "Current app" means the app whose left navigation is open. On `/select-app` every tile stays available, because a user without a selection must be able to choose the app that hosts the page.

## Impact

- Capability: `app-shell` (ADDED requirements). The disabled option replaces the "Choosing the current app does nothing" scenario of `use-glass-select-for-app-switcher` with a stricter rule: no server action is called because the option cannot be chosen.
- Affected code: `packages/nextjs/app-shell` (`app-picker.tsx`, `app-switcher.tsx`, styles, tests). All six apps receive the change through the shared package. No new dependency.
