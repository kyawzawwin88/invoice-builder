## 1. Send action

- [ ] 1.1 Attach the ready PDF and refuse drafts, void invoices and invoices without a ready PDF
- [ ] 1.2 Build the subject and body from the stored issued values
- [ ] 1.3 Unit tests for each server scenario, including ownership and transport failures

## 2. Review and send

- [ ] 2.1 Show recipients, invoice number and attachment in the confirmation dialog
- [ ] 2.2 Offer the send step only on an issued invoice's detail page, explain when the PDF is not ready, and remove it from the edit page
- [ ] 2.3 Unit tests for the page and dialog states

## 3. Checks

- [ ] 3.1 Verify delivery and attachment bytes through a local Mailpit
- [ ] 3.2 `pnpm lint`, `pnpm typecheck`, `pnpm test` at 100% coverage, `pnpm arch` and `pnpm build`
- [ ] 3.3 `openspec validate --all --strict`
