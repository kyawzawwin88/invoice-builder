## Why

GitHub issue #86 (https://github.com/kyawzawwin88/invoice-builder/issues/86): add light and dark mode. The default is the system preference, and the main content background must not be colorful. Builds on the liquid glass tokens from `revamp-liquid-glass-ui` (issue #71), whose `:root` values are light text over a dark backdrop and so are not a usable light palette.

## What Changes

- Add theme modes System (default), Light, and Dark to the shared app shell (`packages/nextjs/app-shell`) so all six apps get them with no per-app theme code.
- Resolve the theme from the stored choice, or from `prefers-color-scheme` when none is stored, and set `data-theme` and the `dark` class on `<html>` before first paint with an inline script rendered by the shared `AppShell`.
- Persist the choice in the `ib-theme` cookie (path `/`, one year, `SameSite=Lax`). Cookies ignore ports, so apps on the same host share the choice when the user switches apps.
- Add an accessible System / Light / Dark radio group to the shared left nav, below the app switcher.
- Give `:root` a real light `--lq-*` palette (dark text, light glass) and keep `[data-theme='dark'], .dark` as the dark palette. Replace the colorful gradient body backdrop with one neutral canvas color per theme.
- Update DESIGN.md: theme modes, system default, neutral main background, and color values.
- Keep routes, behaviour, and data access unchanged. Apps only add `suppressHydrationWarning` to `<html>` because the script changes its attributes before hydration.

## Assumptions

- Persistence is client-side per browser; nothing is stored on the server or in the user profile.
- Without JavaScript the light theme shows, since the resolved theme is applied by script.

## Impact

- Affected spec: `design-system`.
- Affected code: `packages/nextjs/app-shell` and the `<html>` element of each app's root layout.
