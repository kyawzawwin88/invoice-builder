## ADDED Requirements

### Requirement: Statement amounts are remaining balances
A statement SHALL list each open invoice (issued, due soon or overdue) with its remaining balance in the invoice's currency, and one total balance for each currency. The panel, the PDF and the email SHALL show the same balances, with the precision of each currency.

#### Scenario: Two currencies
- **WHEN** a statement covers an invoice with $60.00 remaining and one with JPY 5,000 remaining
- **THEN** the PDF, the panel and the email show a USD total of 60.00 and a JPY total of 5,000, and no combined total

#### Scenario: No open invoices
- **WHEN** a statement covers no open invoices
- **THEN** it shows a balance of 0 in the customer's default currency

### Requirement: Earlier statements and events stay usable
A statement stored before balances were separated by currency SHALL still be shown, downloaded and sent with the values it was generated with. The worker SHALL render request events of the previous shape.

#### Scenario: Earlier statement
- **WHEN** a customer's latest statement was generated before this change
- **THEN** the panel shows its balance in its currency and it can be downloaded and emailed

#### Scenario: Event in flight
- **WHEN** the worker receives a request event with one currency and one balance
- **THEN** it renders the PDF with that currency and balance
