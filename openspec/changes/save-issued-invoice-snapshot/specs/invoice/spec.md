## ADDED Requirements

### Requirement: Issuing a draft
The server SHALL issue an owner's draft only when the issuance check succeeds, writing the status `issued`, the number, issue date, due date and snapshot together. A draft that already has a number SHALL keep its number and dates.

#### Scenario: Ready draft
- **WHEN** an owner issues a ready draft
- **THEN** the status, number, dates and complete snapshot are stored and returned

#### Scenario: Repeated or concurrent calls
- **WHEN** a draft is issued more than once, one after another or at the same time
- **THEN** every call returns the same values and the snapshot is written once

#### Scenario: Edited or numbered while being issued
- **WHEN** the draft changes or is numbered between the check and the write
- **THEN** it is checked again, and an assigned number is neither changed nor replaced

#### Scenario: Refused
- **WHEN** the draft is incomplete or not a draft, the id is unknown or another owner's, or the customer has no name
- **THEN** the reason is returned, nothing is written and no number is consumed

### Requirement: Issued invoices keep what was issued
An invoice with a snapshot SHALL be listed, shown, searched and grouped by customer from the snapshot. An invoice without one SHALL read as before.

#### Scenario: Later changes
- **WHEN** the customer is renamed or the live invoice fields are written after issuance
- **THEN** the snapshot, list and detail are unchanged

#### Scenario: Legacy invoice
- **WHEN** an invoice saved without a snapshot is read
- **THEN** its stored fields and the current customer name are shown

### Requirement: Issued status
`issued` SHALL be labelled "Issued", be selectable as a list filter, and count as issued and open wherever those status groups are used.

#### Scenario: Open
- **WHEN** a customer has an issued invoice
- **THEN** it is open on the customer page, statement and client portal and is part of payment records
