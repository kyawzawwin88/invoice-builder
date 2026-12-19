## 1. Implementation (per app)

- [x] 1.1 Customer domain: `list.ts` (parse, search, sort, rows), `list-view.tsx` (list UI), `listSummaries` service read
- [x] 1.2 Invoice domain: owner-scoped `lastInvoiceDates` read
- [x] 1.3 Route `/customers` guarded by `requireSession()`, composing both reads
- [x] 1.4 Dashboard link and shared list styles
- [x] 1.5 Unit tests at 100% coverage in all six apps

## 2. Docs and checks

- [x] 2.1 Update README notes
- [x] 2.2 `pnpm check` passes
- [x] 2.3 `openspec validate add-customer-list --strict` passes
