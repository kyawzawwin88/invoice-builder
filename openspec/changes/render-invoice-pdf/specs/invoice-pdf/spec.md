## ADDED Requirements

### Requirement: Render an issued invoice
The renderer SHALL return a PDF that shows the invoice number, issue date, due date, seller name and billing address, customer name and billing address, every line item, the totals and the payment instructions of the issued invoice it is given.

#### Scenario: Complete invoice
- **WHEN** an issued invoice is rendered
- **THEN** the PDF text contains each of those values, and multi-line addresses keep their line breaks

#### Scenario: Repeated rendering
- **WHEN** the same invoice is rendered twice
- **THEN** both PDFs have identical bytes

#### Scenario: Incomplete input
- **WHEN** the invoice number, issue date, due date, seller, customer, currency or line items are missing
- **THEN** an error is returned and no PDF is produced

### Requirement: Line items
Each line SHALL show its description, quantity, unit price and amount. The amount SHALL be quantity × unit price rounded half away from zero to the currency's precision.

#### Scenario: Long description
- **WHEN** a description is wider than its column
- **THEN** it wraps, no text is lost, and the next line starts below it

#### Scenario: More lines than fit on a page
- **WHEN** the line items need more than one page
- **THEN** every line is printed once, the table heading repeats on each page, and the totals and payment instructions follow the last line

### Requirement: Amounts
The subtotal, tax and total SHALL be the snapshot's stored amounts, shown with the currency code and the currency's own decimals. The tax rate SHALL be shown when there is one.

#### Scenario: Two-decimal currency
- **WHEN** a USD invoice has a stored total of 123456 minor units
- **THEN** the total reads 1,234.56 with the code USD

#### Scenario: Zero-decimal currency
- **WHEN** a JPY invoice has a stored total of 1500 minor units
- **THEN** the total reads 1,500 with the code JPY, and a unit price of 10.5 keeps its fraction

#### Scenario: No tax rate
- **WHEN** the tax rate is null
- **THEN** no percentage is shown and the stored tax amount is printed

### Requirement: Payment instructions
The PDF SHALL state the amount to pay, the due date, the payment terms in days, the seller to pay, and the invoice number to quote as the payment reference.

#### Scenario: Instructions
- **WHEN** an invoice with payment terms of 30 days is rendered
- **THEN** the instructions show the total, due date, 30 days, seller name and invoice number
