## Why

Issue #112 moves customer CSV import and export out of the Next.js request. Parsing a 500 KB file and writing an export of a large customer list are CPU work that should not hold a web request, and the repository's rule is to use Go for CPU-intensive work. `add-customer-statement` already put PDF generation in a Go worker behind QStash; CSV follows the same shape.

## What Changes

- New Go worker `packages/go/customer-csv`, a stateless module shaped like `packages/go/statement-pdf` (signature check, QStash publisher, one endpoint). It parses and maps import files, and writes export files. It never touches MongoDB.
- Next.js starts a job instead of doing the work. The import action authorizes the user, creates a job document, and publishes `customer.csv.import.requested`. Export does the same with `customer.csv.export.requested`.
- The worker answers through QStash with `customer.csv.import.parsed` or `customer.csv.import.failed`, and `customer.csv.export.generated` or `customer.csv.export.failed`. A signature-verified callback route `/api/webhooks/customer-csv` validates the answer with Zod and applies it.
- The import callback applies the parsed rows with the existing customer service (`importCustomers`): the same validation, duplicate, workspace and plan-limit rules as manual entry. The job ends `finished` with the created count and the skipped rows, or `failed`.
- The export callback stores the CSV on the job. The customer list's export button starts a job, shows progress, and downloads the file when it is ready.
- The import page and the export button poll the job's status through a session-checked action until it finishes or fails.
- **Behaviour change:** the import no longer shows a row-by-row preview before saving, because rows are checked after the worker has parsed them. The result page lists every skipped row with its reason, as before.
- Removed from Next.js: the inline CSV row mapping, the inline CSV writer, the `/customers/export` route handler, and the `previewImport` service method.

## Capabilities

### Modified Capabilities

- `customer`: CSV import and export run as background jobs.

## Impact

- New `packages/go/customer-csv`; new files `csv-job-*.ts` and `export-customers.tsx` in `packages/nextjs/customer`; `getCsvJobService` in the customer runtime; `startCustomerExport` and `csvJobStatus` workspace actions; `customerCsvCallback` workspace route.
- Each of the six apps: a `src/app/api/webhooks/customer-csv/route.ts`, two server action wrappers, and no `customers/export/route.ts`.
- `ToolbarButton` in the app shell for an action that runs in the page.
- `@upstash/qstash` becomes a dependency of the customer package, as it is of the statement package.
- New environment variables: `CUSTOMER_CSV_WORKER_URL`, `CUSTOMER_CSV_PORT`, `CUSTOMER_CSV_CALLBACK_BASE_URL` and `CUSTOMER_CSV_CALLBACK_BASE_URL_<APP_ID>`.
- Out of scope: changing import columns, validation rules, duplicate handling, plan limits, or the export columns.
