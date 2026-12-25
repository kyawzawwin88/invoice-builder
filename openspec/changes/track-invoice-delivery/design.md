## Context

`createSendInvoiceEmail` in `packages/nextjs/workspace` reads the issued email from `InvoicePdfService.issuedEmail`, resolves recipients and calls `Notifier.send` once. D7 of `email-issued-invoice-pdf` left delivery records to this change. `pdf-store.ts` in `packages/nextjs/invoice` is the existing pattern for an owner-scoped job with conditional writes.

## Decisions

- D1. A delivery is one intended send of one invoice. It stores the owner, the invoice, a unique delivery key, the To and CC recipients, a status and its attempts with start time, end time and outcome. It lives in the app's own database, in the invoice package. The email body and the PDF are not copied into it.
- D2. Statuses are `sending`, `sent`, `failed` and `unconfirmed`. `failed` means the provider definitely did not accept the message, including when email is not configured. `unconfirmed` means it may have: the request got no answer, or an answer that does not settle it, such as HTTP 5xx or 409. A delivery left in `sending` for five minutes, for example after a crash, is treated as `unconfirmed`.
- D3. The attempt is stored before the provider is called and settled after. Starting an attempt is a single conditional write, so concurrent calls start one attempt. If the outcome cannot be stored after the provider accepted the message, the delivery stays `sending` and becomes `unconfirmed`. It is never recorded as failed.
- D4. The send form carries a delivery key made when the page is rendered. A second submission with the same key sends nothing and reports the stored delivery. A successful send refreshes the page, so a later deliberate send has a new key and is a new delivery. While any delivery of the invoice is `sending`, a new one is refused.
- D5. A retry is an explicit user action on a `failed` or `unconfirmed` delivery. It uses the stored recipients and the same delivery key. The server checks again that the invoice can be emailed.
- D6. `EmailMessage` gains an optional idempotency key. The Resend adapter sends it as the `Idempotency-Key` header. Confirm the header, its retention period and its same-payload rule in Resend's documentation before implementing. An `unconfirmed` delivery can be retried only within that retention period, counted from its first attempt. After it, the page tells the user to check with the customer before sending again.
- D7. Mailpit has no idempotency support, so a retry after an `unconfirmed` outcome can show two messages there. This affects local development only.
- D8. The notifier reports whether a failure is definite through a typed error. Its fixed, safe messages stay as they are. Stored failure messages use only those fixed texts, never provider responses, and recipients are never logged.

## Rollback

The new collection is additive. Reverting the code restores sending without records and leaves the collection unused.
