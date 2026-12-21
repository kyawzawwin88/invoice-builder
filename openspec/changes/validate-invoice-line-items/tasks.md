## 1. Shared invoice package

- [x] 1.1 Add row rules, blank-row drop and `validateDraft` to `validation.ts`
- [x] 1.2 Return per-row errors from the service and actions, and echo them in `InvoiceFormState`
- [x] 1.3 Store valid rows with numeric values; map them to form text with `lineItemsOf`; add `lineItems` to the service
- [x] 1.4 Render row errors with `aria-invalid` in `LineItemsEditor`
- [x] 1.5 Pass the stored rows to the editor from the edit-invoice page

## 2. Checks

- [x] 2.1 Unit tests keep 100% coverage
- [x] 2.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch` pass
- [x] 2.3 `openspec validate validate-invoice-line-items --strict` passes
