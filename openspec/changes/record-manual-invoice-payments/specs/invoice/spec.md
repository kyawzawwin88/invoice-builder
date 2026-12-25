## ADDED Requirements

### Requirement: Record a manual payment
The server SHALL record a payment with an amount, a date and a reference on the owner's issued, due-soon or overdue invoice, in all six apps. The invoice detail page SHALL offer **Record payment**, with the remaining balance, on those invoices only.

#### Scenario: Partial payment
- **WHEN** the owner records a valid payment below the remaining balance
- **THEN** it is stored, the remaining balance shown falls by that amount, and the invoice status is unchanged

#### Scenario: Full payment
- **WHEN** a payment brings the remaining balance to zero
- **THEN** the same write marks the invoice as paid, with the latest payment date as its paid date, and Record payment is no longer offered

#### Scenario: Not payable
- **WHEN** a payment is submitted for a draft or a paid invoice, also by calling the action directly
- **THEN** it is refused, the stored invoice is unchanged and the user is told why

#### Scenario: No access
- **WHEN** the request has no session, or the id is unknown, malformed or another owner's
- **THEN** nothing is read or changed, and the user is sent to sign in or gets a not-found response

### Requirement: Payment validation
The amount SHALL be greater than zero, have no more decimals than the invoice currency, and not exceed the remaining balance. The date SHALL be a real calendar day, not before the issue date and not in the future in every time zone. The reference SHALL be 1 to 100 characters after trimming. Each invalid field SHALL show its own error and keep what was entered.

#### Scenario: Above the balance
- **WHEN** the amount is more than the remaining balance
- **THEN** nothing is stored and the amount error states the remaining balance

#### Scenario: Currency precision
- **WHEN** the owner enters `10.50` on a JPY invoice or `10.505` on a USD invoice
- **THEN** nothing is stored and the amount error is shown

#### Scenario: Invalid date or reference
- **WHEN** the date is missing, impossible, before the issue date or in the future, or the reference is blank or too long
- **THEN** nothing is stored and the field's error is shown

#### Scenario: Concurrent payments
- **WHEN** two different payments that together exceed the remaining balance are submitted at the same time
- **THEN** only one is stored and the other is refused with the new remaining balance

### Requirement: Duplicate payments
The server SHALL store a payment with the same amount, date and trimmed reference only once per invoice, also when it is submitted concurrently or after the invoice became paid.

#### Scenario: Submitted twice
- **WHEN** the same payment is submitted again, by a double click, a retry or a second tab
- **THEN** one payment is stored and the user is told that it was already recorded

#### Scenario: Different reference
- **WHEN** a payment has the same amount and date but another reference, and fits the balance
- **THEN** it is stored as a separate payment
