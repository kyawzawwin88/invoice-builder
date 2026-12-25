## 1. Implementation

- [x] 1.1 Customer invoice rows with total, remaining balance and currency, from the existing balance and status rules
- [x] 1.2 Outstanding and overdue totals per currency on the customer's Invoices tab
- [x] 1.3 Outstanding per currency on the customer list, from one owner-scoped query, with the grouped sort
- [x] 1.4 Payment insights from the settled rule and unreversed payments
- [x] 1.5 Statement lines and balances per currency in the event, store, panel and email, with old statements readable
- [x] 1.6 Go statement worker renders each currency with its own precision and accepts the previous event shape
- [x] 1.7 Client portal shows remaining balances, with online payment unavailable
- [x] 1.8 Unit tests at 100% coverage for every scenario in the specs

## 2. Checks

- [x] 2.1 `pnpm lint`
- [x] 2.2 `pnpm typecheck`
- [x] 2.3 `pnpm test` (100% coverage)
- [x] 2.4 `pnpm arch`
- [x] 2.5 `pnpm build`
- [x] 2.6 `openspec validate --all --strict`
