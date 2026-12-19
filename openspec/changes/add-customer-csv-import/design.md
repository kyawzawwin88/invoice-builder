## Context

Customers live in each app's own MongoDB database and every read and write is scoped to the owner. `validateCustomer` holds the field rules and `duplicateWarnings` holds the duplicate rules. Both are shared by all six apps through `@invoice-builder/nextjs-customer`.

## Decisions

1. **Synchronous, one request per step.** Parsing, preview, and import run server-side in a server action. No QStash event is used: the work stays inside one app and one request, so no app or worker boundary is crossed. A limit keeps the request small: at most 1,000 data rows and 500 KB of text (half of the 1 MB default Next.js server action body, because the text is sent again in later steps). A larger file is refused with a clear message before anything else runs.
2. **Small RFC 4180 parser in `csv.ts`.** Quoted fields, doubled quotes, commas and line breaks inside quotes, CRLF or LF, and a leading BOM. No dependency is added for about forty lines of code. A quote left open at the end of the file is an error.
3. **Stateless steps.** The server keeps no import session. The file text travels in a hidden field between steps, bounded by the 1 MB limit. Each step re-parses and re-checks the text, so the final import never trusts a previous preview.
4. **Three steps, one action.** `upload` parses the file and suggests a mapping by matching header names to field labels or names. `preview` applies the user's mapping and classifies rows. `import` classifies again and saves the valid rows.
5. **Mappable fields are the existing customer fields.** A column maps to one field or to "Ignore". Each field takes at most one column. An unmapped optional field stays empty. A blank currency cell or an unmapped currency uses the default `USD`, and blank payment terms use the default 30, as in manual entry.
6. **Same rules as manual entry.** `service.previewImport` and `service.importCustomers` call `validateCustomer` for each row and `duplicateWarnings` against the owner's customers. Nothing re-implements a rule.
7. **Duplicates are skipped.** A row that matches an existing customer, or an earlier valid row in the same file, under the `add-customer-validation` rules is a duplicate. It is shown in the preview, never saved, and reported. There is no per-row "Save anyway". Rows that are invalid are skipped too, and the valid rows still import.
8. **Idempotent by the duplicate rules.** A retry finds the earlier rows as duplicates under the same name and billing email rule, so it creates nothing new. No import key or hash is stored. A second request for the same file made at the same moment can race, as two manual creates can; there is no unique index.
9. **Error report.** The result lists each skipped row with its row number and reason, and offers the same report as a CSV download (`row,reason`). The download is a `data:` link built from the result, so no extra route is needed. The page reuses the app shell form and table styles; no new styles. Row 1 is the header, so the first customer row is row 2, matching a spreadsheet.
10. **Ownership.** The page and the action call `auth.requireSession()`. The service only reads and writes through the owner-scoped store, so another user's or another app's customers are never compared or created.

## Risks / Trade-offs

- A hidden field carries up to 500 KB between steps. That is simpler than a server-side session and stays under the default 1 MB server action body limit, so no app configuration changes.
- Duplicate detection is case-insensitive on name and billing email only, as in manual entry. Two rows with the same name but different people are skipped.
- The import is not transactional across rows. Each valid row is inserted in one `insertMany`, and a failure surfaces as an error for the whole step with no partial report.
- Recovery: customers added by a wrong import can be archived or deleted one at a time. Bulk undo is out of scope.
