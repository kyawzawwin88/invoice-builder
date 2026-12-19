## ADDED Requirements

### Requirement: Import customers from CSV
Each of the six apps SHALL let a signed-in user import customers from a CSV file at `/customers/import`. The user SHALL upload the file and map its columns to customer fields. Only customers owned by the user in that app SHALL be compared or created. A request without a valid session SHALL be redirected to `/login`.

#### Scenario: Upload and map
- **WHEN** a signed-in user uploads a CSV file with a header row
- **THEN** the page lists the file's columns and lets the user map each to a customer field or ignore it
- **AND** columns whose header matches a field name or label are mapped by default

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/customers/import`
- **THEN** it is redirected to `/login`

#### Scenario: File too large
- **WHEN** the file is larger than 500 KB or has more than 1,000 data rows
- **THEN** nothing is previewed or saved
- **AND** the page explains the limit

#### Scenario: Unreadable file
- **WHEN** the file is empty, has no data rows, or has a quoted field that is never closed
- **THEN** nothing is previewed or saved
- **AND** the page explains the problem

### Requirement: Preview before saving
The import SHALL show a preview that marks each row valid, invalid, or duplicate before anything is saved. Saving SHALL happen only when the user confirms the import.

#### Scenario: Preview rows
- **WHEN** the user maps the columns and asks for a preview
- **THEN** each row is shown as valid, invalid with its field errors, or duplicate with its reason
- **AND** no customer is created

### Requirement: Same rules as manual entry
Each row SHALL be checked with the same validation rules and the same duplicate rules as a customer entered by hand. A row that matches an existing customer, or an earlier valid row of the same file, SHALL be a duplicate and SHALL be skipped.

#### Scenario: Invalid row
- **WHEN** a row has no name or an invalid billing email
- **THEN** the row is invalid, is not saved, and the other valid rows still import

#### Scenario: Duplicate of an existing customer
- **WHEN** a row has the name or billing email of an existing customer, in any letter case
- **THEN** the row is a duplicate and is skipped

#### Scenario: Duplicate inside the file
- **WHEN** two rows of the file share a name or billing email
- **THEN** the first valid row imports and the later row is a duplicate

#### Scenario: Defaults
- **WHEN** a row leaves the currency or payment terms blank, or the columns are not mapped
- **THEN** the customer gets the default currency and payment terms used for manual entry

### Requirement: Retry does not duplicate
Importing the same file again SHALL NOT create any customer that an earlier import created.

#### Scenario: Retry
- **WHEN** the user imports a file and then imports the same file again
- **THEN** the second import creates no customer
- **AND** reports every row as a duplicate

### Requirement: Error report
After an import the page SHALL list each skipped row with its row number and the reason, and SHALL offer the report as a CSV download with the columns `row` and `reason`.

#### Scenario: Report
- **WHEN** an import skips invalid or duplicate rows
- **THEN** the page shows the number of customers created and one entry per skipped row with its row number and reason
- **AND** a download link gives the same entries as CSV

#### Scenario: Nothing skipped
- **WHEN** every row imports
- **THEN** the page shows the number of customers created and no error report
