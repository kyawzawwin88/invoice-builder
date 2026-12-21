## ADDED Requirements

### Requirement: Line items in the draft editor
The shared draft-invoice editor SHALL let a user add, edit and remove line-item rows, each with a description, a quantity and a unit price.

#### Scenario: Draft without line items
- **WHEN** the editor opens a draft that has no line items
- **THEN** it shows no rows and an "Add line item" control

#### Scenario: Add and edit a row
- **WHEN** the user chooses "Add line item" and types in a row's inputs
- **THEN** a row with labelled description, quantity and unit price inputs is appended and only that row changes

#### Scenario: Remove a row
- **WHEN** the user chooses "Remove line item N"
- **THEN** only row N is removed

### Requirement: Rows travel with the form
The editor SHALL submit its rows as raw text with the form, and the form state SHALL echo them so they are not lost after a submit or validation error.

#### Scenario: Malformed submission
- **WHEN** the submitted rows are missing or malformed
- **THEN** they are read as an empty list

#### Scenario: Validation error
- **WHEN** a submit fails validation
- **THEN** the returned form state carries the submitted rows

### Requirement: Drafts saved before line items existed
A stored draft without a line-item field SHALL open with an empty list of rows.

#### Scenario: Legacy draft
- **WHEN** a stored draft has no `lineItems` field
- **THEN** the mapping used to open it yields an empty list
