## ADDED Requirements

### Requirement: Saved recurring invoices are visible
The Recurring Invoice tab SHALL list every recurring invoice the signed-in user saved for the customer, next due first.

#### Scenario: After saving
- **WHEN** the user saves a recurring invoice
- **THEN** it appears in the list without a page reload
- **AND** the form is empty again
