## 1. Renderer

- [x] 1.1 Create the `packages/go/invoice-pdf` module with the same `lint`, `typecheck` and `test` scripts as `statement-pdf`, and update the lockfile
- [x] 1.2 Define the issued invoice input and reject incomplete input
- [x] 1.3 Format amounts, unit prices and line amounts with exact integer arithmetic
- [x] 1.4 Render the header, billing details, line items, totals and payment instructions, including wrapping and page breaks
- [x] 1.5 Cover every statement with unit tests that check the PDF's text, not only its header

## 2. Docs and checks

- [x] 2.1 Describe the package in `README.md` where the Go packages are listed
- [x] 2.2 Pass lint, typecheck, 100% unit coverage, the architecture checks and `openspec validate --all --strict`
