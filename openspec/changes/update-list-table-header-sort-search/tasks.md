## 1. Shared header

- [x] 1.1 Add `SortableHeader` to `@invoice-builder/nextjs-app-shell`, export it, style the end-aligned icon
- [x] 1.2 Unit tests for active and inactive headers

## 2. Customer list

- [x] 2.1 Remove the sort link bar and its styles; use sortable headers for Name, Outstanding and Last invoice
- [x] 2.2 One search input matching name, email and tags; remove the tag input and datalist
- [x] 2.3 Unit tests: header links, direction flip, icon, `aria-sort`, tag and name search

## 3. Docs and checks

- [x] 3.1 Update DESIGN.md "List tables"
- [x] 3.2 lint, typecheck, test (100% coverage), arch pass
- [x] 3.3 `openspec validate update-list-table-header-sort-search --strict` passes
