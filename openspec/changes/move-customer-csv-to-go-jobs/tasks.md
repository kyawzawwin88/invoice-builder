## 1. Go worker

- [x] 1.1 `packages/go/customer-csv`: module, `main.go`, signature check and QStash publisher copied from the statement worker
- [x] 1.2 `internal/csvfile`: RFC 4180 reader, import limits and messages, column mapping, export writer with formula neutralising
- [x] 1.3 `internal/worker`: one endpoint, signature check, import and export events, oversize answer replaced by a failure

## 2. Customer package

- [x] 2.1 `csv-job-contracts.ts`: Zod schemas for every event
- [x] 2.2 `csv-job-store.ts` and `csv-job-service.ts`: job documents, start, status, apply callback
- [x] 2.3 `csv-job-route.ts` and `csv-job-config.ts`: signature-verified callback, QStash publisher, callback URL
- [x] 2.4 Import form follows a job; `ExportCustomers` button starts one and downloads the file
- [x] 2.5 Remove the inline row mapping, CSV writer, `exportHref`, and `previewImport`

## 3. Workspace and apps

- [x] 3.1 `startCustomerExport` and `csvJobStatus` actions, `customerCsvCallback` route, `getCsvJobService`
- [x] 3.2 Per app: webhook route and two action wrappers; remove `customers/export/route.ts`
- [x] 3.3 `ToolbarButton` in the app shell
- [x] 3.4 `.env.example` and README

## 4. Contract and size fixes (follow-up)

- [x] 4.1 Header-only import in Next.js (`readImportHeaders`); the worker owns row count and quote checks
- [x] 4.2 Go validates every request payload; callback route answers 413 over 1 MB; strict base64
- [x] 4.3 Functions and files back within the size limits (`csv-job-service`, `csv-import-actions`, `csv-job-view`, `csv-job.css`)

## 5. Proof

- [x] 5.1 Go unit tests at 100% of testable statements; `go vet`; `gofmt`
- [x] 5.2 Unit tests for every event schema, the job service and store, the route, the polling hook, and both screens
- [x] 5.3 lint, typecheck, 100% coverage, architecture checks, `openspec validate --all`
