## Why

Issue #123 (https://github.com/kyawzawwin88/invoice-builder/issues/123) asks for a breadcrumb on each page navigation so signed-in users see where they are and can move back up the hierarchy.

## What Changes

- Add a shared `Breadcrumbs` component to `packages/nextjs/app-shell`. It derives the trail from the current pathname using a static route-segment label map. Dynamic segments show the generic label "Details".
- `AppShell` renders it at the top of the main content when a `sideNav` is passed (authenticated pages). Public pages (login, register, select-app, portal) pass no `sideNav` and show none.
- Every crumb except the last links to its ancestor route. The last crumb is the current page, not a link, with `aria-current="page"`.
- Style it with DESIGN.md tokens (translucent glass, light and dark, visible focus). Update `DESIGN.md`.

## Capabilities

### New Capabilities

- `page-breadcrumbs`: the breadcrumb trail on authenticated pages of all six apps.

## Impact

- `packages/nextjs/app-shell/src` (component, route map, styles, tests, `index.ts`, `app-shell.tsx`) and `DESIGN.md`. All six apps get it through the shared shell with no per-app wiring.
