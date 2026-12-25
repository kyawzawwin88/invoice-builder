## ADDED Requirements

### Requirement: Portal shows remaining balances
The client portal SHALL show each issued invoice's total and remaining balance in the invoice's currency, and one statement balance for each currency.

#### Scenario: Partially paid invoice
- **WHEN** a customer opens the portal with an open invoice of $100.00 that has $60.00 remaining
- **THEN** the portal shows a total of $100.00, a balance of $60.00 and a statement balance of $60.00

### Requirement: Online payment is unavailable
The apps SHALL NOT take a payment through the client portal. The portal SHALL NOT offer a payment form, and a submitted payment SHALL be refused before the payment provider is called.

#### Scenario: Open invoice
- **WHEN** a customer views an open invoice in the portal
- **THEN** no payment form is shown

#### Scenario: Payment submitted anyway
- **WHEN** a payment for an open invoice is submitted from an old page
- **THEN** the customer is told that online payment is not available, nothing is charged and the invoice does not change
