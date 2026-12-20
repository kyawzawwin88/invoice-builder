## ADDED Requirements

### Requirement: Export customers to CSV

A signed-in user SHALL be able to download the customer list as a CSV file from the customer list screen. The file SHALL contain each customer's name, email, address, tax ID, currency, tags, status, and created date, and SHALL be named `customers-YYYY-MM-DD.csv`.

#### Scenario: Export the list

- **WHEN** a signed-in user selects Export customers to CSV
- **THEN** the browser downloads a UTF-8 CSV file with a header row and one row per customer

#### Scenario: Export respects the current view

- **WHEN** the list is searched, filtered by tag, showing archived customers, or sorted
- **THEN** the exported file contains the same customers in the same order

### Requirement: Export is scoped to the user's own customers

The export SHALL be built on the server from the signed-in user's customers in the current app only. A request without a valid session SHALL NOT return customer data.

#### Scenario: Other users and apps

- **WHEN** another user or another app holds customers
- **THEN** none of them appear in the file

### Requirement: Exported cells are safe to open in a spreadsheet

A cell that starts with `=`, `+`, `-`, `@`, a tab, or a carriage return SHALL be prefixed with a single quote so a spreadsheet reads it as text. Cells with commas, quotes, or line breaks SHALL be quoted with embedded quotes doubled.

#### Scenario: Formula in a name

- **WHEN** a customer's name is `=SUM(A1)`
- **THEN** the exported cell is `'=SUM(A1)`
