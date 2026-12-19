## 1. Domain (per app)

- [x] 1.1 Add `customer` domain: validation, store, runtime, service, actions, form
- [x] 1.2 Add routes `/customers/new` and `/customers/[id]/edit`, guarded by `requireSession()`
- [x] 1.3 Add dashboard link to create a customer
- [x] 1.4 Unit tests at 100% coverage in all six apps

## 2. Docs and checks

- [x] 2.1 Update README notes
- [x] 2.2 `pnpm check` passes (lint, typecheck, test with coverage, arch, build)
- [x] 2.3 `openspec validate add-customer-management --strict` passes
