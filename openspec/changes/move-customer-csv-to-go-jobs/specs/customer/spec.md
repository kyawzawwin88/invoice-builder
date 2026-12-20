## ADDED Requirements

### Requirement: CSV import runs as a background job
A signed-in user's customer CSV import SHALL run as a background job. The import action SHALL check the session, create a job owned by the user, and queue the file and the column mapping for a Go worker. The page SHALL show progress until the job finishes or fails, and then the customers created and each skipped row with its reason. This requirement replaces the preview step of the import: rows are checked after the worker has parsed them.

#### Scenario: Import runs in the background
- **WHEN** a signed-in user maps the columns of a valid file and starts the import
- **THEN** the page shows that the import is running
- **AND** when the worker has answered, the page shows the customers created and the skipped rows with their reasons

#### Scenario: Rows follow the manual entry rules
- **WHEN** an import has an invalid row, a duplicate of an existing customer, a duplicate inside the file, or more rows than the plan allows
- **THEN** each of those rows is skipped with the reason manual entry would give, because the rows are saved with the same rules as a customer entered by hand
- **AND** the valid rows are saved

#### Scenario: Unreadable or oversized file
- **WHEN** the file is larger than 500 KB (500,000 UTF-8 bytes, not characters), or its header row has a quoted field that is never closed
- **THEN** the upload step explains the problem and no job starts
- **WHEN** the worker finds no data rows, more than 1,000 data rows, or a quoted field that is never closed after the header
- **THEN** the job fails, no customer is created, and the page explains the problem

#### Scenario: Duplicate delivery
- **WHEN** QStash delivers the worker's answer to an import more than once
- **THEN** the customers are created once

#### Scenario: Another user's job
- **WHEN** a user asks for the status of a job that another user started
- **THEN** the answer is the same as for a missing job

#### Scenario: Job that never finishes
- **WHEN** a job is still open ten minutes after its last change
- **THEN** it is shown as failed so the user can start again

### Requirement: CSV export runs as a background job
A signed-in user's export of the customer list SHALL run as a background job. The export action SHALL check the session, read only the user's customers in that app with the list's search, filters and sort, create a job owned by the user, and queue the customers for a Go worker. The browser SHALL download `customers-YYYY-MM-DD.csv` when the job has finished. The file SHALL have the same columns, order, quoting, and formula neutralising as before.

#### Scenario: Export in the background
- **WHEN** a signed-in user selects Export customers to CSV
- **THEN** the page shows that the export is being prepared
- **AND** the browser downloads the file when the worker has written it

#### Scenario: Export respects the current view
- **WHEN** the list is searched, filtered by tag, showing archived customers, or sorted
- **THEN** the exported file contains the same customers in the same order

#### Scenario: Too many customers
- **WHEN** the customers do not fit in one queue message
- **THEN** no job is queued
- **AND** the page asks the user to narrow the list

#### Scenario: Another user or app
- **WHEN** another user or another app holds customers
- **THEN** none of them appear in the file

### Requirement: Worker events are validated on both sides
Every event between Next.js and the CSV worker SHALL be checked against a schema before it is used. Next.js SHALL reject an answer that fails its schema, and the worker SHALL reject a request that fails its checks. The callback route SHALL verify the QStash signature against the raw body and the app's callback URL before it reads the payload. A message SHALL stay under the 1 MB queue limit in both directions.

#### Scenario: Unsigned or forged answer
- **WHEN** a request to `/api/webhooks/customer-csv` has no signature, a signature made with another key, or a signature for another body or URL
- **THEN** it is rejected with 401
- **AND** no job changes

#### Scenario: Invalid answer
- **WHEN** a signed answer has an unknown event, a missing owner, a row with a missing field, or a CSV that is not whole-group padded base64
- **THEN** it is rejected with 400
- **AND** no job changes

#### Scenario: Invalid request payload
- **WHEN** the worker receives a signed request with an unknown field, an over-long or missing value, a mapping with an unknown field, a callback URL that is not a URL, an export customer with a missing or null field, or any data after the event
- **THEN** the worker rejects it and publishes nothing

#### Scenario: Oversized callback body
- **WHEN** a request to `/api/webhooks/customer-csv` has a body over 1,000,000 bytes
- **THEN** reading stops at that size and it is rejected with 413
- **AND** no job changes

#### Scenario: Oversized request
- **WHEN** a request to the worker is over 1,000,000 bytes
- **THEN** the worker rejects it and publishes nothing

#### Scenario: Oversized answer
- **WHEN** the worker's answer would exceed 1,000,000 bytes
- **THEN** the worker publishes a failure instead
- **AND** the job fails with a message that asks the user to split the file or narrow the list

#### Scenario: Failure reasons are safe
- **WHEN** queueing a job or applying an answer fails
- **THEN** the job shows a fixed message
- **AND** no database error, queue response, or token appears in it
