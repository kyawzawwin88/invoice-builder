## 1. Shared invoice package

- [x] 1.1 Add `LineItem`, row operations, tolerant `readLineItems` parser and `lineItemsOf` mapping in `line-items.ts`
- [x] 1.2 Add `LineItemsEditor` component using `GlassButton` and `GlassInput`
- [x] 1.3 Wire the component into `InvoiceEditor` with `initialLineItems`
- [x] 1.4 Echo submitted rows in `InvoiceFormState` from the create and update actions
- [x] 1.5 Add optional `lineItems` to `InvoiceDoc`

## 2. Checks

- [x] 2.1 Unit tests keep 100% coverage
- [x] 2.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch` pass
- [x] 2.3 `openspec validate add-invoice-line-items --strict` passes
