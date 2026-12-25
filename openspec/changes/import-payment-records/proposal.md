## Why

A small business that is paid by bank transfer has to read its statement and record each payment by hand. Importing the statement rows into a review queue is the first step towards reconciliation. Issue #187.

## What Changes

- In the Small Business app, the owner uploads a CSV of bank or payment records, maps its columns, and sees how many records were imported and every skipped row with its reason.
- A review queue at `/payment-records` lists the owner's imported records in a "To review" state. The invoice list links to it.
- The customer CSV Go worker also parses payment CSV files behind QStash.
- Nothing changes on any invoice.

## Assumptions

- A1. The source is a CSV file uploaded by the user. Bank connections and feeds are out of scope.
- A2. The user maps columns for date, amount, reference, payer and currency. Date and amount are required. The user chooses the date format (`YYYY-MM-DD`, `DD/MM/YYYY` or `MM/DD/YYYY`). A blank or unmapped currency uses the currency the user chooses for the file.
- A3. Amounts are integers in the currency's minor units, parsed from text without float arithmetic.
- A4. Zero, negative and invalid rows are skipped and listed with row number and reason. Valid rows still import. Reference and payer may be blank.
- A5. Importing the same file again adds nothing. Identical rows inside one file are all kept: the fingerprint includes the row's occurrence number. A unique index per owner holds this under concurrent and repeated delivery.
- A6. Go parses the CSV behind QStash, in the existing customer CSV worker. Next.js validates and stores.
- A7. Shared code is generic. Only the Small Business app composes it, so the other five apps have no page, action or route for it.

## Decisions

- D1. A new package, `@invoice-builder/nextjs-payment-records`, owns the records. `nextjs-payments` is card and autopay billing, a different domain.
- D2. The worker reuses its endpoint and the `CUSTOMER_CSV_WORKER_URL` and `CUSTOMER_CSV_CALLBACK_BASE_URL` settings, so there is no new configuration.
- D3. Amounts use a dot for decimals. Commas are accepted only as thousands separators in groups of three.
- D4. The day rules of manual payments apply: a real calendar day, not in the future in any time zone. A record may predate any invoice.
- D5. A currency must be one the app supports, so its minor units are known.
- D6. Records already imported are listed as skipped rows with the reason "Already imported".
- D7. The fingerprint is the date, amount, currency, reference, payer and occurrence. Importing a file again with a different mapping or date format can therefore add records.
- D8. The queue is reached from the invoice list's toolbar, through a generic option of the shared workspace pages. The side navigation is unchanged.
- D9. Limits are those of customer import: 500 KB, 1,000 rows, 1 MB per QStash message. Reference and payer are at most 200 characters.

## Capabilities

### New Capabilities
- `payment-records`: import bank or payment records from CSV into a review queue.

## Impact

`packages/nextjs/payment-records` (new), `packages/go/customer-csv`, `packages/nextjs/customer` (exports the CSV header reader and job poller), `packages/nextjs/invoice` (exports amount and day parsing), `packages/nextjs/workspace` (invoice list links), `packages/nextjs/app-shell` (breadcrumb label), `apps/small-business`. Two new collections in the Small Business database. Three new QStash events each way: `payment.csv.import.requested`, `.parsed` and `.failed`. No migration.

Rollback: remove the Small Business routes. The two collections hold only imported records and no invoice depends on them.

Out of scope: match suggestions (#188), confirming matches and posting payments (#189), foreign-currency settlement (#201), bank connections, other file formats.
