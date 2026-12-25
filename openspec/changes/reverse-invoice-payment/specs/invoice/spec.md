## ADDED Requirements

### Requirement: Reverse a payment
The server SHALL reverse a payment recorded on the owner's invoice, in all six apps, by adding a reversal entry with the opposite amount, the reason and the time. It SHALL leave the original entry unchanged. The invoice detail page SHALL offer **Reverse** on each payment that is not reversed, and on nothing else.

#### Scenario: Partly paid invoice
- **WHEN** the owner reverses a payment on an open invoice
- **THEN** the remaining balance rises by the payment's amount

#### Scenario: Paid invoice
- **WHEN** the owner reverses a payment on an invoice that its recorded payments had settled
- **THEN** the same write makes the invoice open again without a paid date, its due status follows its due date, and Record payment is offered with the new balance

#### Scenario: Marked paid without covering payments
- **WHEN** the reversed payment is on an invoice marked paid whose recorded payments did not cover the total
- **THEN** the reversal is stored and the invoice stays paid

#### Scenario: Paid again
- **WHEN** a later payment settles the invoice after a reversal
- **THEN** the paid date is the latest date among payments that are not reversed

#### Scenario: No access
- **WHEN** the request has no session, or the invoice or payment is unknown, malformed or another owner's
- **THEN** nothing is changed, and the user is sent to sign in or gets a not-found response

### Requirement: Reversal reason
The reason SHALL be 1 to 200 characters after trimming. An invalid reason SHALL show an error and keep what was entered.

#### Scenario: Blank or too long
- **WHEN** the reason is blank or longer than 200 characters
- **THEN** nothing is stored and the reason error is shown

### Requirement: Reversed once
The server SHALL reverse each payment at most once, also when it is submitted concurrently, and SHALL refuse to reverse a reversal.

#### Scenario: Submitted twice
- **WHEN** the same reversal is submitted again, by a double click, a retry or a second tab
- **THEN** one reversal is stored and the user is told that the payment was already reversed

#### Scenario: Original payment retried
- **WHEN** the reversed payment is submitted again with the same amount, date and reference
- **THEN** it is refused as a duplicate and the balance is unchanged

### Requirement: Payment audit history
The invoice detail page SHALL show the original payment and its reversal as separate entries, with the reversal's reason and date.

#### Scenario: After a reversal
- **WHEN** the owner opens an invoice with a reversed payment
- **THEN** both entries are shown, and the original keeps its amount, date and reference
