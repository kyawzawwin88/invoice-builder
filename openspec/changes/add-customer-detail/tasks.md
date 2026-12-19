## 1. Implementation (per app)

- [x] 1.1 Invoice domain: owner-scoped read of a customer's invoices, newest first
- [x] 1.2 Invoice status-to-tone mapping and totals (outstanding, overdue) computed from listed invoices
- [x] 1.3 Customer domain: detail view component
- [x] 1.4 Route `/customers/[id]` guarded by `requireSession()`, not-found for missing or foreign customers
- [x] 1.5 Link customer rows in `/customers` to the detail page
- [x] 1.6 Shared status badge styles in `packages/nextjs/app-shell/src/styles.css`
- [x] 1.7 Unit tests at 100% coverage in all six apps

## 2. Docs and checks

- [x] 2.1 Update README notes if routes are documented
- [x] 2.2 `pnpm check` passes
- [x] 2.3 `openspec validate add-customer-detail --strict` passes
