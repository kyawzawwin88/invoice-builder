## ADDED Requirements

### Requirement: Download a sample customer CSV
The customer import page SHALL offer a "Download sample CSV" link that downloads `customers-sample.csv`. Its header row SHALL hold the importer's customer field labels, and it SHALL include at least one example row that passes the importer's row validation.

#### Scenario: Download the sample
- **WHEN** a signed-in user opens `/customers/import`
- **THEN** a "Download sample CSV" link downloads `customers-sample.csv`
- **AND** the file's columns match the fields the importer accepts

### Requirement: No external sync entry point on the customer list
The customer list SHALL NOT link to the external sync page while that sync is unavailable. The `/customers/sync` route SHALL remain.

#### Scenario: List toolbar
- **WHEN** a signed-in user opens `/customers`
- **THEN** no "Sync with Xero, QuickBooks or HubSpot" link is shown
