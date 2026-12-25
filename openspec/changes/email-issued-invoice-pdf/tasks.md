## 1. Send action

- [x] 1.1 Attach the ready PDF and refuse drafts, void invoices and invoices without a ready PDF
- [x] 1.2 Build the subject and body from the stored issued values
- [x] 1.3 Unit tests for each server scenario, including ownership and transport failures

## 2. Review and send

- [x] 2.1 Show recipients, invoice number and attachment in the confirmation dialog
- [x] 2.2 Offer the send step only on an issued invoice's detail page, explain when the PDF is not ready, and remove it from the edit page
- [x] 2.3 Unit tests for the page and dialog states

## 3. Checks

- [x] 3.1 Verify delivery and attachment bytes through a local Mailpit
- [x] 3.2 `pnpm lint`, `pnpm typecheck`, `pnpm test` at 100% coverage, `pnpm arch` and `pnpm build`
- [x] 3.3 `openspec validate --all --strict`
