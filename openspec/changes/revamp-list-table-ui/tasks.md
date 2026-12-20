## 1. Shared container

- [x] 1.1 `ListTable` component in `packages/nextjs/app-shell`, exported from the package
- [x] 1.2 Styles: bounded glass box, header and toolbar rows, compact rows
- [x] 1.3 Unit tests for the component and styles

## 2. Customer list

- [x] 2.1 Render `CustomerList` through `ListTable`, with the empty states inside it
- [x] 2.2 Pass the action links from the page; drop the loose heading and link row
- [x] 2.3 Unit test: title, actions, search and table are in one container (AC1)

## 3. Docs

- [x] 3.1 DESIGN.md "List tables" section

## 4. Checks

- [x] 4.1 lint, typecheck, test, arch pass
- [x] 4.2 `openspec validate revamp-list-table-ui --strict` passes
