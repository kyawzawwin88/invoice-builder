## 1. Shared customer package

- [x] 1.1 Add `duplicates.ts` with the owner-scoped, case-insensitive name and billing email match, excluding the edited customer
- [x] 1.2 Return `warnings` from `service.create` and `service.update` unless `confirmed`
- [x] 1.3 Carry `warnings` and `confirmDuplicate` through the shared actions
- [x] 1.4 Show warnings beside fields with `aria-describedby`, and a "Save anyway" button

## 2. Checks

- [x] 2.1 Unit tests keep 100% coverage
- [x] 2.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch`, `pnpm build` pass
- [x] 2.3 `openspec validate add-customer-validation --strict` passes
