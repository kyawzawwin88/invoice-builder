## ADDED Requirements

### Requirement: Totals are computed in the currency's precision
One pure function SHALL compute subtotal, tax and total from line items, currency and tax rate as integers in the currency's ISO 4217 minor units. Each line amount SHALL be rounded to that precision, the subtotal SHALL be the sum of the line amounts, tax SHALL be the subtotal times the rate, rounded once, and the total SHALL be the subtotal plus tax. Rounding SHALL be half away from zero.

#### Scenario: Two-decimal currency
- **WHEN** the currency is USD, the rows are 3 × 0.10 and 1 × 9.99, and the tax rate is 8.25
- **THEN** the subtotal is 1029, the tax is 85 and the total is 1114 minor units

#### Scenario: Zero-decimal currency
- **WHEN** the currency is JPY, the row is 2.5 × 3 and the tax rate is 10
- **THEN** the subtotal is 8, the tax is 1 and the total is 9

#### Scenario: No tax rate or no rows
- **WHEN** the tax rate is empty, or there are no line items
- **THEN** the tax is 0 when the rate is empty, and every amount is 0 when there are no rows

### Requirement: The server computes and stores the totals
The server SHALL compute the totals on create and update and store them on the draft. It SHALL ignore any totals the client sends.

#### Scenario: Save
- **WHEN** a draft is created or updated with valid rows
- **THEN** the stored draft carries the totals computed from those rows, its currency and its tax rate

#### Scenario: Draft saved before totals existed
- **WHEN** a draft without stored totals is read
- **THEN** its totals are computed from its rows, currency and tax rate

### Requirement: Editor and saved invoice show the same amounts
The editor SHALL show subtotal, tax and total live, computed by the same function, formatted in the invoice currency with its own decimals. A reopened draft SHALL show its stored amounts.

#### Scenario: Live preview
- **WHEN** the user changes a row, the tax rate or the currency
- **THEN** the shown amounts update and equal what the server stores on save

#### Scenario: Reopen
- **WHEN** a saved draft's edit page is opened
- **THEN** the editor shows the stored subtotal, tax and total until an input changes
