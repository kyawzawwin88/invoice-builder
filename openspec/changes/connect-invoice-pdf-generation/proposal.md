## Why

GitHub issue #179 (https://github.com/kyawzawwin88/invoice-builder/issues/179): the Go renderer from #178 can turn an issued invoice into a PDF, but nothing calls it. A user cannot generate or download an invoice PDF.

## What Changes

- A Go worker endpoint in `packages/go/invoice-pdf` receives `invoice.pdf.requested` from QStash, calls the existing renderer, and answers through QStash with `invoice.pdf.generated` or `invoice.pdf.failed`.
- The invoice package stores one PDF job per invoice with the status `pending`, `ready` or `failed`, and publishes the request.
- A signature-verified callback route, `/api/webhooks/invoice-pdf`, validates the answer with Zod and applies it once.
- The invoice detail page shows the PDF status with controls to generate, retry and download.
- A download route returns the PDF only to the signed-in owner of the invoice.
- All six apps export the new routes and action.
- The QStash code of the Go workers and the Next.js domains moves into shared packages; their behaviour does not change.

Out of scope: emailing the PDF (#180), delivery tracking (#181), changes to the PDF's layout or content, and customer-portal downloads.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `invoice-pdf`: generation jobs, retries and authorized downloads are added to the renderer.
