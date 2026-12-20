## Why

GitHub issue #82 (https://github.com/kyawzawwin88/invoice-builder/issues/82): the customer list shows its title, action links, search and table as loose pieces on the page. They should read as one compact boxed table, and the same container should serve every list.

## What Changes

- Add a shared `ListTable` container to `packages/nextjs/app-shell`. It holds a title and actions header row, a toolbar row (search, filters, sort), and the table or empty state, inside one bordered `--lq-*` glass box with compact rows.
- The customer list renders through `ListTable`. The page passes its action links as an `actions` prop instead of rendering a heading and a link paragraph above the list.
- `DESIGN.md` gains a "List tables" section.
- Unchanged: routes, data access, search, sort, archive toggle, empty states, table semantics, `--lq-*` tokens, the admin shell.

## Assumptions

- `@invoice-builder/nextjs-customer` depends on `@invoice-builder/nextjs-app-shell`, as `auth` already does.
- Follow-up, not in this change: other tables (`statement` panel, customer import form and sync view, client portal views, customer invoices view) adopt `ListTable` in later changes, because each also mixes in data loading or form behaviour.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell/src` (`list-table.tsx`, `styles.css`, `index.ts`, tests), `packages/nextjs/customer/src/list-view.tsx` and test, `packages/nextjs/workspace/src/pages.tsx`, `DESIGN.md`.
