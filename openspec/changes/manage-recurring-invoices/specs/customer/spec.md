## ADDED Requirements

### Requirement: Several recurring invoices per customer
The Recurring Invoice tab SHALL let the user add, edit, pause, resume and remove any number of recurring invoices for one customer.

#### Scenario: Two subscriptions due together
- **WHEN** two active recurring invoices of one customer fall due and autopay is on
- **THEN** each is charged once for its period

#### Scenario: Resume after a pause
- **WHEN** the user resumes a recurring invoice whose due date has passed
- **THEN** its next due date is the first one from today on
- **AND** the periods it was paused for are not charged

### Requirement: Remove a recurring invoice
Removing a recurring invoice SHALL stop its future charges and keep past charges and invoices.

#### Scenario: Remove
- **WHEN** the user chooses Remove and confirms
- **THEN** it leaves the list and is never charged again
