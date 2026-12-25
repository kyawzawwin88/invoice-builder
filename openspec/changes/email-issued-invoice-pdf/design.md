## Context

`createSendInvoiceEmail` in `packages/nextjs/workspace` already joins customers, invoices and the notifier. `EmailMessage` already supports attachments in every adapter. `InvoicePdfService.download` already returns the owner's ready PDF with a safe filename and refuses void invoices.

## Decisions

- D1. The action reads the PDF on the server through `InvoicePdfService.download`. The browser sends only the invoice id and the per-contact choices, never a file, address or amount.
- D2. Sending requires a ready PDF. The action does not generate one or wait for one. Without it the user gets a fixed message that says to generate the PDF first. This keeps generation in the existing PDF panel.
- D3. The server enforces eligibility. Hiding the control is only a convenience.
- D4. An issued invoice that is unpaid, partly paid, overdue or paid can be sent. Drafts and void invoices cannot.
- D5. The subject and body come from the issued snapshot, number, due date and stored total. Later customer edits do not change them. Recipients come from the customer's current contacts, or its billing email when it has none, as today.
- D6. The review uses the existing send form and confirmation dialog from the shared liquid glass components.
- D7. Nothing is stored about the send. #181 adds delivery records.

## Rollback

No data changes. Reverting the code restores the plain-text email.
