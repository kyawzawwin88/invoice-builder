## ADDED Requirements

### Requirement: Import payment records from CSV
The Small Business app SHALL let a signed-in user upload a CSV file, map its columns to date, amount, reference, payer and currency, choose a date format and a file currency, and see the imported count and every skipped row with its reason.

#### Scenario: Mixed file
- **WHEN** a file holds valid, zero, negative and unreadable rows
- **THEN** the valid rows are imported and each other row is listed with its row number and reason

#### Scenario: Missing choices
- **WHEN** date or amount is unmapped, a field is mapped twice, or no date format or currency is chosen
- **THEN** nothing is queued and the choices are kept

### Requirement: Review queue
The app SHALL list the owner's imported records with date, payer, reference, amount with currency and a "To review" state, offer a text search, show an empty state, and link to the queue from the invoice list.

#### Scenario: Empty queue
- **WHEN** the owner has no records
- **THEN** the queue says so and offers the import

### Requirement: Import once
The system SHALL store each record of a file once, also when the file is imported again, two imports run at the same time, or a QStash message is delivered more than once. Identical rows within one file SHALL all be stored.

#### Scenario: Same file again
- **WHEN** an imported file is imported again
- **THEN** no record is added and its rows are listed as already imported

### Requirement: Owner and app scope
Every read and write SHALL be scoped to the signed-in owner and the app. Importing SHALL never change an invoice, its balance or its payments. Apps other than Small Business SHALL have no page, action or route for payment records.

#### Scenario: No access
- **WHEN** a request has no session or names another owner's import
- **THEN** nothing is read or changed

### Requirement: Limits and failures
File size, row count and event payloads SHALL be limited and validated at each boundary. Failures SHALL show a fixed message without internal causes, and logs SHALL contain no payment data.

#### Scenario: Too large
- **WHEN** a file is over 500 KB or has more than 1,000 rows
- **THEN** nothing is imported and a fixed message says to split the file
