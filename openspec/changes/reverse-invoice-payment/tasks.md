## 1. Implementation

- [x] 1.1 Reversal entry and reason validation
- [x] 1.2 One conditional write: owner, payment present, not yet reversed, status and `paidAt` recalculated
- [x] 1.3 Paid date ignores reversed payments and reversals
- [x] 1.4 Service results for reversed, already reversed, invalid reason and not found
- [x] 1.5 Shared action, exported by all six apps
- [x] 1.6 Reverse control and both entries on the detail page, from shared liquid glass components
- [x] 1.7 Unit tests at 100% coverage, including concurrent submissions

## 2. Checks

- [x] 2.1 `pnpm lint`
- [x] 2.2 `pnpm typecheck`
- [x] 2.3 `pnpm test` (100% coverage)
- [x] 2.4 `pnpm arch`
- [x] 2.5 `pnpm build`
- [x] 2.6 `openspec validate --all --strict`
