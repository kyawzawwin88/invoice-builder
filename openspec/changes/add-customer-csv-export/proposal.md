## Why

Issue #19 asks that a signed-in user can take their customer list out of Invoice Builder as a CSV file, for example to open it in a spreadsheet or keep a backup. The export must match what the user sees, stay inside their own data, and be safe to open in a spreadsheet.

## What Changes

- A new `Export customers to CSV` link on the customer list downloads `customers-YYYY-MM-DD.csv`.
- The link carries the current search, tag filter, archived state, and sort, so the file holds the rows the list shows.
- A shared route handler reads the signed-in user's customers through the existing owner-scoped `listSummaries` and the existing list query logic (`buildCustomerList`). It does not duplicate any filter or sort rule.
- Every cell is checked for spreadsheet formula injection and quoted with the existing CSV helper.

## Impact

- `packages/nextjs/customer`: new `export.ts` (`customersCsv`, `exportFilename`), `exportHref` in `list.ts`, and `listSummaries` also returns tax ID, billing address, and created date.
- `packages/nextjs/workspace`: `customersCsv` route handler and the export link on the customers page.
- Each of the six apps: `src/app/customers/export/route.ts` re-exporting the handler.

## Assumptions

- Columns: name, email, address, tax ID (blank when none), currency, tags (joined with `; `), status (`Active` or `Archived`), created date (UTC, `YYYY-MM-DD`). Contacts and notes are not exported.
- Delivery is a route handler (`GET /customers/export`), the same pattern as the statement PDF route. It returns `text/csv; charset=utf-8` with a dated attachment filename and `Cache-Control: private, no-store`.
- Rows are separated by CRLF. There is no row limit beyond the user's own data.
- Out of scope: CRM features, scheduled or emailed exports, import changes, custom fields (#25).
