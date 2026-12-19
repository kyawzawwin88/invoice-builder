## 1. Customer domain additions (per app)

- [x] 1.1 `store.listOwned`, `service.list`, and the customer option returned by `create`
- [x] 1.2 `addCustomerInline` action reusing `readFields` and the service's validation
- [x] 1.3 `onCreated` callback and "Customer added" status on the customer form

## 2. Invoice domain (per app)

- [x] 2.1 Validation, store, runtime, service, server actions
- [x] 2.2 Draft editor with customer picker, prefill, and inline add
- [x] 2.3 Routes `/invoices/new` and `/invoices/[id]/edit` guarded by `requireSession()`, plus dashboard link
- [x] 2.4 Unit tests at 100% coverage in all six apps

## 3. Ownership follow-up (#7)

- [x] 3.1 Server-side `ownsCustomer` port on invoice create and update, wired from the customer service in `src/app/invoices/actions.ts`
- [x] 3.2 `customerId` rejection tests for create and update; `onCreated` form test waits for the effect

## 4. Checks

- [x] 4.1 `pnpm check` passes (lint, typecheck, test with coverage, arch, build)
- [x] 4.2 `openspec validate add-invoice-customer-picker --strict` passes
