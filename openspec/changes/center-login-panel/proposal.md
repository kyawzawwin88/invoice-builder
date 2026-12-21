## Why

GitHub issue #156 (https://github.com/kyawzawwin88/invoice-builder/issues/156): the login page should be center aligned, with the left navigation and everything in it removed. The page should show only the login panel.

## What Changes

- New `CenteredShell` in the shared app-shell package: applies the saved theme, offers a skip link, and centers one glass panel horizontally and vertically in the viewport. No aside, app links, brand, theme toggle, or app switcher.
- The shared `LoginPage` renders `LoginForm` inside `CenteredShell`, so `/login` in all six apps shows only the sign-in panel.
- `RegisterPage`, `SelectAppPage`, and `AppShell` are unchanged. Sign-in behaviour (submit, errors, redirect) is unchanged.

## Impact

- Capabilities: `identity-access` (ADDED). Affected code: `packages/nextjs/app-shell`, `packages/nextjs/auth`.
- Uses default `--lq-*` tokens and existing glass components only.
