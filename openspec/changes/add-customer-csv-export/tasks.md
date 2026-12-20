## 1. Customer package

- [x] 1.1 `export.ts`: `customersCsv` (columns, formula neutralising, quoting) and `exportFilename`
- [x] 1.2 `exportHref` in `list.ts`; `listSummaries` returns tax ID, address, created date

## 2. Workspace and apps

- [x] 2.1 `customersCsv` route handler in `createWorkspaceRoutes`: session check, owner-scoped read, `buildCustomerList`
- [x] 2.2 Export link on the customers page
- [x] 2.3 Per app: `src/app/customers/export/route.ts` (six apps)

## 3. Proof

- [x] 3.1 Unit tests for CSV output, formula neutralising, quoting, filters, scoping, and headers
- [x] 3.2 lint, typecheck, 100% coverage, architecture checks
