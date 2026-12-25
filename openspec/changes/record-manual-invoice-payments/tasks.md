## 1. Implementation

- [x] 1.1 Payment validation and exact minor-unit parsing
- [x] 1.2 One conditional write: owner, payable status, balance, duplicate, paid at zero
- [x] 1.3 Service results for recorded, duplicate, over balance, not payable and not found
- [x] 1.4 Shared action, exported by all six apps
- [x] 1.5 Record payment form on the detail page, from shared liquid glass components
- [x] 1.6 Unit tests at 100% coverage, including concurrent submissions

## 2. Checks

- [x] 2.1 `pnpm lint`
- [x] 2.2 `pnpm typecheck`
- [x] 2.3 `pnpm test` (100% coverage)
- [x] 2.4 `pnpm arch`
- [x] 2.5 `pnpm build`
- [x] 2.6 `openspec validate --all --strict`
