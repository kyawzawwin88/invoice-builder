## 1. Implementation

- [x] 1.1 Store: owner-scoped `listOwned`, newest created first
- [x] 1.2 Service: `list` rows with customer id, optional number, date, status, currency and totals, sorted newest date first; `storedTotals` shared with `totals`
- [x] 1.3 View: shared `InvoiceList` with `ListTable`, status badges, empty state, row link to the edit page
- [x] 1.4 Shared `InvoicesPage` composing invoice rows with customer names; `/invoices` route in all six apps
- [x] 1.5 Side navigation Invoice item and dashboard Invoices card open `/invoices`
- [x] 1.6 Unit tests at 100% coverage, including owner and app isolation

## 2. Checks

- [x] 2.1 `pnpm lint`
- [x] 2.2 `pnpm typecheck`
- [x] 2.3 `pnpm test` (100% coverage)
- [x] 2.4 `pnpm arch`
- [x] 2.5 `openspec validate --all --strict`
