## ADDED Requirements

### Requirement: Customer balances from invoices and payments
Outstanding SHALL be the sum of the remaining balances of a customer's open invoices (issued, due soon or overdue). Overdue SHALL be the part of it that is past due. A remaining balance SHALL be the issued total minus recorded payments that were not reversed. Draft, paid and void invoices SHALL add nothing. Only the signed-in user's invoices in that app SHALL count.

#### Scenario: Partially paid invoice
- **WHEN** a customer has an issued invoice of $100.00 with a recorded payment of $40.00
- **THEN** outstanding is $60.00

#### Scenario: Overdue part
- **WHEN** a customer has an overdue invoice with $50.00 remaining and an issued invoice with $30.00 remaining that is not due
- **THEN** outstanding is $80.00 and overdue is $50.00

#### Scenario: Reversed payment
- **WHEN** a payment that settled an invoice is reversed
- **THEN** the invoice's full balance counts as outstanding again

#### Scenario: Not owed
- **WHEN** a customer has only draft, paid and void invoices
- **THEN** outstanding and overdue are 0 in the customer's default currency

#### Scenario: Customer changed after issuing
- **WHEN** a customer's default currency changes after an invoice was issued
- **THEN** the invoice still counts in the currency and for the customer it was issued with

### Requirement: Currency totals stay separate
Customer views SHALL show one total for each currency that is owed, and SHALL NOT convert or add amounts across currencies. The customer's default currency SHALL come first and the others SHALL follow by currency code. Amounts SHALL use the precision of their currency.

#### Scenario: Two currencies
- **WHEN** a customer whose default currency is USD owes $60.00 and JPY 5,000
- **THEN** outstanding shows both amounts separately, USD first, and the JPY amount without decimals

### Requirement: Invoice amounts on the customer page
Each invoice on the customer's Invoices tab SHALL show its total and, when it is open, its remaining balance, both in the invoice's currency.

#### Scenario: Partially paid row
- **WHEN** an open invoice of $100.00 has $60.00 remaining
- **THEN** its row shows a total of $100.00 and a balance of $60.00

### Requirement: Outstanding on the customer list
The customer list SHALL show each customer's outstanding totals, read for all customers in one owner-scoped query. Sorting by outstanding SHALL group customers by the currency of their first total, by code, and SHALL apply the direction to the amount within each group, with ties ordered by name.

#### Scenario: Sort within a currency
- **WHEN** the list is sorted by outstanding, descending, with customers owing USD 10, EUR 5 and USD 90
- **THEN** the order is EUR 5, USD 90, USD 10

### Requirement: Payment insights use settled invoices
Payment insights and late-payer flags SHALL treat an invoice as paid or open by the same rule as the invoice page. The paid date SHALL be the date recorded when the invoice was settled. The last payment SHALL be the latest payment that was not reversed, including part payments, else the latest paid date.

#### Scenario: Nothing left to pay
- **WHEN** an issued invoice has a known total and nothing left to pay
- **THEN** it does not count as an open invoice for the late-payer rule

#### Scenario: Reversed payment
- **WHEN** a reversal reopens an invoice
- **THEN** the invoice counts as open and the reversed payment is not the last payment
