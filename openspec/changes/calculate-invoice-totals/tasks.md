## 1. Shared invoice package

- [x] 1.1 Add `computeTotals`, `previewTotals`, `currencyDigits` and `formatMoney` in `totals.ts`
- [x] 1.2 Compute and store totals on create and update in the service; add `totals` to the service and store types
- [x] 1.3 Show live totals in the editor with `TotalsSummary`, and the stored totals until an input changes
- [x] 1.4 Pass the stored totals to the editor from the edit-invoice page

## 2. Checks

- [x] 2.1 Unit tests keep 100% coverage
- [x] 2.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch` pass
- [x] 2.3 `openspec validate calculate-invoice-totals --strict` passes
