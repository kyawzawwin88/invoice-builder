## 1. Renderer

- [ ] 1.1 Create the `packages/go/invoice-pdf` module with the same `lint`, `typecheck` and `test` scripts as `statement-pdf`, and update the lockfile
- [ ] 1.2 Define the issued invoice input and reject incomplete input
- [ ] 1.3 Format amounts, unit prices and line amounts with exact integer arithmetic
- [ ] 1.4 Render the header, billing details, line items, totals and payment instructions, including wrapping and page breaks
- [ ] 1.5 Cover every statement with unit tests that check the PDF's text, not only its header

## 2. Docs and checks

- [ ] 2.1 Describe the package in `README.md` where the Go packages are listed
- [ ] 2.2 Pass lint, typecheck, 100% unit coverage, the architecture checks and `openspec validate --all --strict`
