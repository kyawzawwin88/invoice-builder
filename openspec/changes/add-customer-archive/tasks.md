## 1. Customer domain (each of the six apps)

- [ ] 1.1 Add optional `archivedAt` to the customer store, with owner-scoped archive and unarchive operations
- [ ] 1.2 Filter archived customers from owner listings by default, with an option to include them
- [ ] 1.3 Add guarded delete that refuses when the customer has invoices
- [ ] 1.4 Add server actions for archive, unarchive, and delete, guarded by `requireSession()`

## 2. UI (each of the six apps)

- [ ] 2.1 Detail page: Archived status, Archive or Unarchive action, and Delete only when no invoices exist
- [ ] 2.2 `/customers`: "Show archived" option (`archived=1`) and an "Archived" marker per row
- [ ] 2.3 Invoice editor picker: hide archived customers from new selections and keep an already linked archived customer visible

## 3. Checks

- [ ] 3.1 Unit tests keep 100% coverage
- [ ] 3.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch`, `pnpm build` pass
- [ ] 3.3 `openspec validate add-customer-archive --strict` passes
