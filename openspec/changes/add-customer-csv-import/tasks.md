## 1. Shared customer package

- [x] 1.1 `csv.ts`: RFC 4180 parser with row and size limits
- [x] 1.2 `service.previewImport` and `service.importCustomers` reuse `validateCustomer` and `duplicateWarnings`; `store.insertMany`
- [x] 1.3 `import.ts`: column mapping, suggested mapping, report CSV
- [x] 1.4 `importCustomers` action with `upload`, `preview`, `import` steps
- [x] 1.5 `import-form.tsx` with the existing app shell form and table styles

## 2. Workspace and apps

- [x] 2.1 `CustomerImportPage` in the workspace package and a link on the customers page
- [x] 2.2 Per app: `/customers/import` route and `importCustomers` server action wrapper (six apps)

## 3. Checks

- [x] 3.1 Unit tests keep 100% coverage
- [x] 3.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch`, `pnpm build` pass
- [x] 3.3 `openspec validate add-customer-csv-import --strict` passes
