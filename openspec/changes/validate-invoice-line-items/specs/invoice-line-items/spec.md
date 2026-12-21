## ADDED Requirements

### Requirement: Server validates every line-item row
The server SHALL validate every submitted line-item row on create and update. A description SHALL be trimmed, required and at most 500 characters. A quantity SHALL be a number greater than 0 with at most 2 decimals. A unit price SHALL be a number of 0 or more with at most 2 decimals.

#### Scenario: Invalid row
- **WHEN** a row has an empty description, a quantity of 0 or non-numeric text, or a negative or 3-decimal unit price
- **THEN** nothing is saved and the result carries an error for that row and field

#### Scenario: Blank row
- **WHEN** a row's description, quantity and unit price are all blank
- **THEN** the row is dropped and is not an error

#### Scenario: Any error blocks the save
- **WHEN** any row or any other field fails validation
- **THEN** the whole save is refused and all errors are returned together

### Requirement: Row errors show on the row
The editor SHALL render each row error next to the failing input, mark the input `aria-invalid` and keep the entered rows.

#### Scenario: Failing row
- **WHEN** a save returns an error for row 2's quantity
- **THEN** the "Quantity 2" input is `aria-invalid`, its error text is shown beside it, and the other inputs are not marked

### Requirement: Valid rows persist with the draft
Valid rows SHALL be stored with the draft with numeric quantity and unit price, and SHALL reappear as form text when the draft is reopened.

#### Scenario: Save and reopen
- **WHEN** a draft with valid rows is saved and its edit page is opened
- **THEN** the editor shows the same rows

#### Scenario: Legacy draft
- **WHEN** a stored draft has no `lineItems` field
- **THEN** the edit page opens it with no rows
