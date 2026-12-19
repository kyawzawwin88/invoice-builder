## 1. Audit

- [x] 1.1 Confirm every customer read and write path filters by the signed-in owner and the app's own database (store, service, actions, pages, delete action, invoice customer ownership check)

## 2. Tests

- [x] 2.1 Cross-workspace get, detail, update, archive, unarchive and delete are denied like a missing id and mutate nothing
- [x] 2.2 List and summaries return only the signed-in workspace's customers
- [x] 2.3 Customers in one app's database are invisible to another app for the same workspace
- [x] 2.4 Every customer action rejects an unauthenticated request before touching the service

## 3. Checks

- [x] 3.1 Unit tests keep 100% coverage
- [x] 3.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass
- [x] 3.3 `openspec validate scope-customers-to-workspace --strict` passes
