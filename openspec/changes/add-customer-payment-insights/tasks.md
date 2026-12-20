## 1. Implementation

- [x] 1.1 Invoice: `payment-insights.ts` pure rule with named thresholds
- [x] 1.2 Invoice: nullable `issuedAt`, `dueDate`, `paidAt`; `paidAt` set and cleared on status change
- [x] 1.3 Invoice: owner-scoped aggregated query and service `paymentInsights` / `latePayerIds`
- [x] 1.4 Invoice: `CustomerPaymentInsights` section with the not-enough-data state
- [x] 1.5 Customer: late-payer flag on the list row
- [x] 1.6 Workspace: compose the detail section and the list flags
- [x] 1.7 Unit tests at 100% coverage

## 2. Checks

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch`
- [x] 2.2 `openspec validate add-customer-payment-insights --strict`
