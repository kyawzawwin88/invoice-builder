## Why

Issue #117 (https://github.com/kyawzawwin88/invoice-builder/issues/117) asks to move Logout to the bottom of the left nav and show an avatar with a default image in the button.

## What Changes

- `SideNav` keeps Customer and Invoice at the top and pins Logout (a submit `GlassButton` in the `signOut` form) to the bottom of the full-height nav column; the stacked nav below 768 px keeps it last.
- Logout shows a default avatar (generic user-silhouette SVG shipped in the app shell, decorative, no profile photo field) before its label; its accessible name stays "Logout".
- Update `DESIGN.md`.

## Capabilities

### Modified Capabilities

- `app-shell-nav-buttons`: Logout placement and avatar.

## Impact

- `packages/nextjs/app-shell/src` (`side-nav.tsx`, `default-avatar.tsx`, `styles/detail-nav.css`, tests); `DESIGN.md`. Shared by all six apps; no app-specific code.
