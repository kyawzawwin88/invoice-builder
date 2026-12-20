## Why

GitHub issue #116 (https://github.com/kyawzawwin88/invoice-builder/issues/116): the customer list has a separate "Sort by" link bar and two search boxes (name or email, and tag). Column headers should sort, with the direction icon in the same header, and one search box should cover name and tags.

## What Changes

- Add `SortableHeader` to `@invoice-builder/nextjs-app-shell`: a `th` holding a link to the column's sorted list. The active column shows a direction icon aligned to the end of the cell, sets `aria-sort`, and announces the direction through visually hidden text.
- The customer list drops the "Sort by" bar (`ib-sort`) and sorts through the Name, Outstanding and Last invoice headers. Email stays unsorted.
- The customer list toolbar has one search input, "Search name, email or tag". It matches name, billing email or any tag, ignoring case. The separate tag input and datalist go away.
- The `tag` URL parameter and tag badge links keep working. Clear search clears both the term and the tag.
- DESIGN.md "List tables" asks for clickable sort headers and one search box.

## Assumptions

- Email stays searchable so users do not lose it (leader decision A1).
- The `tag` URL filter is kept for old links and tag badges; only its input is removed (A2).
- The header component lives in `app-shell` and has no app-specific branches (A3).

## Impact

- Capabilities: `app-shell` (ADDED), `customer-management` (MODIFIED search and sort behaviour). Affected code: `packages/nextjs/app-shell`, `packages/nextjs/customer`, `packages/nextjs/workspace` (drops the `tags` prop), `DESIGN.md`.
