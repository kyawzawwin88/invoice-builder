## Why

GitHub issue #96 (https://github.com/kyawzawwin88/invoice-builder/issues/96): action links on data tables, such as "New customer", are plain links beside the title. They should sit in a liquid glass Toolbar, and DESIGN.md should require the same for every data table.

## What Changes

- Add `ActionToolbar` and `ToolbarLink` to `@invoice-builder/nextjs-app-shell`. The toolbar is `role="toolbar"` with an accessible name, built on the Base UI Toolbar (roving focus, arrow keys, Home and End), and styled only with `--lq-*` and `--ib-*` tokens.
- `ListTable` renders its existing `actions` slot through `ActionToolbar`, named "<title> actions". The customer list passes `ToolbarLink` items; no other per-page code.
- DESIGN.md "List tables" requires every data table to put action links in the shared glass action toolbar. The term "action toolbar" is kept distinct from the search and filter "toolbar row".

## Assumptions

- Smallest slice: the toolbar wraps the existing `actions` slot; consumers keep supplying links, now as `ToolbarLink` so Base UI can manage roving focus.
- `@liqui-design/glass` 0.8.0 has no Toolbar, so the Base UI Toolbar (`@base-ui/react`, already a dependency) is used and given the glass look with existing tokens.
- Out of scope: tables that do not use `ListTable`, routes, data, search, sort, tokens.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell` (component, styles, tests), `packages/nextjs/workspace/src/pages-customer.tsx`, `DESIGN.md`.
