## Context

Statement PDFs and customer CSV jobs already use this shape: Next.js publishes an event to QStash, a stateless Go worker does the work and publishes its answer, and a signature-verified route applies it. This change reuses that shape.

## Decisions

- D1. The request is built only from the stored `IssuedSnapshot` and the stored number, issue date and due date. The browser sends only the invoice id. Nothing is recalculated.
- D2. Only an issued invoice with a snapshot, a number and both dates can have a PDF. Drafts, void invoices and invoices issued before snapshots are refused with a message. A void invoice's stored PDF cannot be downloaded, because it still asks for payment.
- D3. There is one job per owner and invoice, enforced by a unique index. Issued content never changes, so a ready PDF is final and is not generated again.
- D4. Each request carries a new `attemptId`, stored on the job. An answer is applied only when the owner, invoice, attempt and `pending` status all match. A duplicate answer, or a late one from an earlier attempt, changes nothing and still gets a 200 response, so QStash stops redelivering it.
- D5. Starting or retrying is one atomic conditional write, so concurrent clicks publish one request. A job that is `pending` for less than 5 minutes cannot be restarted. After 5 minutes it is shown as failed and can be retried, as with statements.
- D6. A publish failure marks that attempt failed. The user sees fixed messages, never QStash responses, tokens or database errors.
- D7. In the worker, an invoice that cannot be rendered is answered with `invoice.pdf.failed`. If the answer cannot be published, the worker returns a non-2xx status so that QStash redelivers the request. Rendering is deterministic, so a redelivery is safe.
- D8. QStash messages are limited to 1 MB. Next.js refuses an oversized request before publishing. The worker answers with `failed` when the encoded PDF does not fit. The callback route stops reading an oversized body.
- D9. The download route checks the session, then loads the invoice and its job by owner. A missing invoice, another user's invoice and an invoice without a ready PDF all return the same 404. The response is `private, no-store`.

- D10. QStash plumbing is shared instead of copied a third time: `packages/go/qstash` (publisher and signature check, used by all three workers) and `packages/nextjs/queue` (configuration, publisher and signature-checked callback route; statements and customer CSV jobs use it too). Existing behaviour is unchanged.
- D11. The page offers Generate, Retry and Download only on an invoice that can have a PDF. The failure message of a `failed` answer is the worker's fixed text.

## Events

| Event | Direction | Fields |
| --- | --- | --- |
| `invoice.pdf.requested` | Next.js to Go | `invoiceId`, `ownerId`, `attemptId`, `callbackUrl`, `invoice` (the renderer's input) |
| `invoice.pdf.generated` | Go to Next.js | `invoiceId`, `ownerId`, `attemptId`, `pdfBase64` |
| `invoice.pdf.failed` | Go to Next.js | `invoiceId`, `ownerId`, `attemptId`, `reason` |

## Configuration

`INVOICE_PDF_WORKER_URL`, `INVOICE_PDF_PORT` (default 8083), `INVOICE_PDF_CALLBACK_BASE_URL` and its per-app override `INVOICE_PDF_CALLBACK_BASE_URL_<APP_ID>` follow the statement variables. The worker endpoint is `POST /invoices/pdf`. It answers 413 to a body over 1 MB. The `QSTASH_*` variables are shared.

## Rollback

The change adds one collection and does not alter invoices. Reverting the code leaves unused job documents and no invoice data to restore.
