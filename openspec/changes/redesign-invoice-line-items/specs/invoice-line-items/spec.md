## ADDED Requirements

### Requirement: Line items table
The invoice form SHALL show line items as one table with a description, quantity, unit price and read-only amount per row, and SHALL always offer at least one row.

#### Scenario: Amount of a line
- **WHEN** the user enters quantity 2 and unit price 1250 on a USD invoice
- **THEN** the row shows the amount $2,500.00

#### Scenario: Last row removed
- **WHEN** the user removes the only row
- **THEN** one blank row remains

### Requirement: Line items from the keyboard
Enter in a line item field SHALL move to the same field of the next row and SHALL NOT submit the invoice.

#### Scenario: Enter on the last row
- **WHEN** the user presses Enter in the last row
- **THEN** a new row is added and its description has focus
