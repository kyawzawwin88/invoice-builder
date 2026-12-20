## Context

`add-customer-statement` established the pattern: Next.js publishes an event to QStash, a stateless Go worker does the CPU work and publishes the answer back, and a signature-verified route applies it. This change reuses that pattern for customer CSV.

## Decisions

### Where the work splits

| Step | Owner |
| --- | --- |
| Session, workspace scope, job document, event publishing | Next.js |
| CSV parsing, size and row limits, column mapping, export writing | Go |
| Row validation, duplicates, plan limit, saving customers | Next.js, the existing customer service |

The worker has no database access, so it cannot know which customers exist. It returns every mapped row, and the callback hands them to `importCustomers`, which applies the rules manual entry uses. One rule set stays in one place.

The upload step still reads the header row in Next.js to build the column-mapping form. The worker parses the whole file again for the job. The header read is small, and it avoids a job round trip before the user can map columns.

### Events

All events are JSON. Next.js sends each `requested` event to `CUSTOMER_CSV_WORKER_URL`; the worker publishes its answer to the request's `callbackUrl`. Both sides validate: Zod in `csv-job-contracts.ts`, explicit checks in Go.

| Event | Direction | Fields |
| --- | --- | --- |
| `customer.csv.import.requested` | Next.js to Go | `jobId`, `ownerId`, `callbackUrl`, `csv`, `mapping` |
| `customer.csv.import.parsed` | Go to Next.js | `jobId`, `ownerId`, `rows` (all customer fields as text, 1 to 1,000 rows) |
| `customer.csv.import.failed` | Go to Next.js | `jobId`, `ownerId`, `reason` |
| `customer.csv.export.requested` | Next.js to Go | `jobId`, `ownerId`, `callbackUrl`, `customers` |
| `customer.csv.export.generated` | Go to Next.js | `jobId`, `ownerId`, `csvBase64` |
| `customer.csv.export.failed` | Go to Next.js | `jobId`, `ownerId`, `reason` |

The worker rows carry no row errors. Row-level errors come from the customer service, which is the only place that can see existing customers and the plan limit.

### Job state

A job document in `customer_csv_jobs` holds `ownerId`, `kind`, `status`, and the result. Status moves `queued`, then `applying` (import only), then `finished` or `failed`. Every query carries `ownerId`. State changes are conditional updates on the expected status, so a duplicate QStash delivery changes nothing: an import is claimed once, and an export is stored once. A job that has not finished after ten minutes is shown as failed so the user can try again.

### Message size

QStash accepts 1 MB per message in each direction. Next.js refuses an oversized request before it publishes, and fails the job with a clear message. The worker replaces an oversized answer with a `failed` event. The existing 500 KB import limit stays, so a legal import file fits.

### Failure messages

A worker or queue failure shows a fixed, user-facing message. Causes such as database errors, QStash responses, and tokens are never copied into a job.

### Preview removed

The import no longer previews rows. A preview needs the rows checked before the user confirms, which would take a second job and a second wait. The result page already lists every skipped row with its reason and a downloadable report, and a repeated import creates no duplicates.
