## Why

Issue #16 (https://github.com/kyawzawwin88/invoice-builder/issues/16) asks for a statement of a customer's open invoices that a user can generate from the customer page, download, and email to the customer. Today the customer page shows invoices and totals but cannot produce a document to send.

## What Changes

- Add a Statement panel to the customer detail page `/customers/[id]` in each of the six apps: generate, view status, download the PDF, email it, and retry what failed.
- Add the shared package `packages/nextjs/statement` (statement store, service, server actions, QStash payload schemas, signed-callback and PDF-download route handlers, panel UI).
- Add the Go worker `packages/go/statement-pdf`: it receives the `statement.pdf.requested` QStash event, verifies its signature, renders the PDF, and answers through QStash with `statement.pdf.generated` or `statement.pdf.failed`.
- Extend `packages/nextjs/notification` with attachments and a Mailpit adapter (`NOTIFICATION_TRANSPORT=mailpit`).
- Let the auth proxy pass `/api/webhooks/*` (QStash deliveries carry no session; each route verifies the QStash signature).
- Add `OPEN_STATUSES` and `openInvoicesOf` next to the existing status rules in `packages/nextjs/invoice`.
- Document the new environment variables in `.env.example`.

Out of scope: scheduled statements, a template editor, payment links, batch statements.

## Impact

- Affected specs: new capability `customer-statement`.
- Affected code: `packages/nextjs/statement` (new), `packages/go/statement-pdf` (new), `packages/nextjs/{workspace,notification,invoice,auth}`, the six apps' route files, `tooling/architecture`.
