## 1. Implementation

- [x] 1.1 Invoice status: `OPEN_STATUSES` and `openInvoicesOf`, reused by `totalsOf`
- [x] 1.2 `packages/nextjs/statement`: open-invoice content, MongoDB store, service, server actions, Zod contracts, signed callback and PDF download routes, panel UI
- [x] 1.3 `packages/go/statement-pdf`: QStash signature verification, PDF rendering, result publishing, `go test` suite
- [x] 1.4 Notification: attachments, Resend mapping, Mailpit adapter
- [x] 1.5 Auth proxy passes `/api/webhooks/*`
- [x] 1.6 Workspace composition (services, actions, pages, routes) and the six apps' route and action files
- [x] 1.7 `.env.example` variables and local-dev values
- [x] 1.8 Unit tests at 100% coverage for the TypeScript packages and apps

## 2. Checks

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm arch`, `pnpm build`
- [x] 2.2 `go vet ./... && go test ./...` in `packages/go/statement-pdf`
- [x] 2.3 `openspec validate add-customer-statement --strict`
