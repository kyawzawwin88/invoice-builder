## 1. Implementation

- [x] 1.1 Service: owner-scoped `detail` reading the invoice once
- [x] 1.2 View: shared `InvoiceDetail` with billing details, dates, line items, totals and actions
- [x] 1.3 Shared `InvoiceDetailPage` composing the customer; `/invoices/[id]` route in all six apps
- [x] 1.4 List and customer history rows open the detail page
- [x] 1.5 Breadcrumb trail for invoice routes
- [x] 1.6 Unit tests at 100% coverage

## 2. Checks

- [x] 2.1 `pnpm lint`
- [x] 2.2 `pnpm typecheck`
- [x] 2.3 `pnpm test` (100% coverage)
- [x] 2.4 `pnpm arch`
- [x] 2.5 `pnpm build`
- [x] 2.6 `openspec validate --all --strict`
