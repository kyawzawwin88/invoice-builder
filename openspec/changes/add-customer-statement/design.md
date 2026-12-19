## Flow

1. The user presses **Generate statement**. The server action resolves the session, loads the customer through the owner-scoped customer service, snapshots the open invoices and balance into a `statements` document (`requested`), and publishes `statement.pdf.requested` to the Go worker through QStash. The event carries the snapshot and the callback URL; the worker has no database access.
2. The worker verifies the `Upstash-Signature` JWT (HS256 with the current signing key, then the next key; `iss`, `exp`, `nbf`, `sub` = its own URL, `body` = SHA-256 of the raw body), renders the PDF, and publishes `statement.pdf.generated` (PDF as base64) or `statement.pdf.failed` (a safe reason) to the callback URL through QStash. If it cannot publish, it answers 502 so QStash redelivers the request.
3. The app's `/api/webhooks/statements` route verifies the QStash signature against the raw body and its own URL, parses the body with the Zod schema, and applies the answer only to the statement whose id and owner match and that is still `requested`. Duplicates answer 200 and change nothing.
4. The user downloads the PDF or presses **Email**. The service claims the statement for sending and sends the stored PDF as an attachment to the recipient. A send failure keeps the PDF.

## Decisions

- **D1 Open invoice.** `due-soon` or `overdue` (`OPEN_STATUSES` in `packages/nextjs/invoice/src/status.ts`, reused by `totalsOf`). Drafts and paid invoices are excluded; no `void` status exists. Balance is the sum of the listed open invoices' `amount`. Amounts are 0 today because invoice issuing does not exist yet, so the balance is 0 until it does.
- **D2 Ownership of code.** `packages/nextjs/statement` owns selection, store, service, actions, contracts, route handlers and UI. Apps only compose it. It imports no customer code: the workspace composition layer supplies a `loadSubject` function that resolves the customer through the existing owner-scoped customer service.
- **D3 Go worker.** `packages/go/statement-pdf` is its own Go module using `github.com/go-pdf/fpdf`. It has no MongoDB access. A `package.json` maps `lint`/`typecheck`/`test` to `go vet`/`go build`/`go test` so turbo runs it.
- **D4 QStash both ways.** Both directions use the QStash REST publish API. The Next.js side verifies with the `@upstash/qstash` `Receiver`; the Go side verifies the JWT itself. Callbacks are idempotent on statement id.
- **D5 Persistence.** MongoDB `statements` collection in each app's own database, scoped by `ownerId` and `customerId` (the session user id is the workspace/owner id in this repo). Fields: `status` (`requested` | `generated` | `sending` | `sent` | `failed`), `failureStage` (`generation` | `sending`), a safe `failureMessage`, timestamps, the snapshot, and the PDF as `Binary`. The latest statement per customer is shown.
- **D6 Ownership.** Every action and read goes through `loadSubject`, which returns null for a customer the session user does not own. State changes are conditional updates that also match the owner.
- **D7 Email.** Recipient is the customer's primary contact (the first contact sent invoices To), else the customer's own email; with neither, the panel explains and shows no send button. `EmailMessage` gains optional `attachments`; the Resend adapter maps them; the Mailpit adapter posts to `$MAILPIT_URL/api/v1/send` (default `http://localhost:8025`) when `NOTIFICATION_TRANSPORT=mailpit`.
- **D8 Retry.** Failed generation: **Retry** resets the same statement to `requested` with fresh content and republishes. Failed sending: **Retry** resends the stored PDF. The panel announces status in a live region (`status`, or `alert` for failures) and refreshes itself every 3 seconds while work is in flight.
- **D9 Configuration.** `QSTASH_URL`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`, `STATEMENT_PDF_WORKER_URL`, `STATEMENT_CALLBACK_BASE_URL`, `MAILPIT_URL`, in `.env.example` with local-dev values. A missing one fails with a message naming only the variable.

## Added choices

- **Callback URL per app.** The six apps listen on different ports, so `STATEMENT_CALLBACK_BASE_URL_<APP_ID>` overrides `STATEMENT_CALLBACK_BASE_URL` for one app.
- **Stale work.** A statement `requested` or `sending` for 5 minutes is shown as failed ("took too long") and can be retried; the retry or send takes it over with a conditional update, so concurrent attempts cannot both proceed. Queue publish failures are stored as `failed` immediately.
- **Webhook path.** The auth proxy lets `/api/webhooks/*` through without a session; the route's signature check is the gate.
- **`packages/go`.** The architecture test that forbade `packages/go` now asserts the foundation folders and that no TypeScript lives under `packages/go`.
- **Recovery.** Nothing is deleted. A failed statement keeps its snapshot, and generating again creates a new statement.
