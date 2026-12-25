## ADDED Requirements

### Requirement: Void an issued invoice
The server SHALL let the owner void an issued, due-soon or overdue invoice with no recorded payment, in all six apps, and SHALL store the trimmed reason, the signed-in user's id and the server time in the same write that sets the void status. The invoice detail page SHALL offer **Void invoice**, asking for the reason and a confirmation, only when voiding is allowed.

#### Scenario: Voided
- **WHEN** the owner confirms voiding with a valid reason
- **THEN** the invoice shows a Void badge with the reason, actor and date, and its number, dates, snapshot, line items and totals are unchanged

#### Scenario: Invalid reason
- **WHEN** the reason is blank or longer than 500 characters after trimming
- **THEN** nothing is stored and the reason field shows its error

#### Scenario: No access
- **WHEN** the request has no session, or the id is unknown, malformed or another owner's
- **THEN** nothing is changed, and the user is sent to sign in or gets a not-found response

### Requirement: Invoices that cannot be voided
The server SHALL refuse to void a draft, a voided invoice, an invoice with any recorded payment and an invoice that shows as paid, and SHALL tell the user why. The database write SHALL enforce the rule.

#### Scenario: Has payments or is paid
- **WHEN** voiding is submitted for a partially or fully paid invoice, one marked paid, or one with a known total of zero
- **THEN** it is refused and the invoice is unchanged

#### Scenario: Voided twice
- **WHEN** a voided invoice is voided again
- **THEN** it is refused and the first reason, actor and time are kept

#### Scenario: Void races a payment
- **WHEN** a void and a payment are submitted at the same time
- **THEN** exactly one succeeds

### Requirement: A void invoice is final
A voided invoice SHALL NOT be edited, deleted, issued again, paid or moved to another status, and its number SHALL NOT be reused.

#### Scenario: Payment on a void invoice
- **WHEN** a payment is submitted for a voided invoice, with valid or invalid fields, also when it was voided after the page loaded
- **THEN** nothing is stored and the user is told the invoice is void

#### Scenario: Status write
- **WHEN** a status change is applied to a voided invoice
- **THEN** it is refused and the invoice stays void

### Requirement: Void invoices are not owed
The invoice list SHALL show and filter **Void**. A voided invoice SHALL show no payment status or due-date flag, SHALL count toward no outstanding, overdue, open-statement, late-payer or payment-insight figure, and SHALL NOT be payable in the client portal.

#### Scenario: Past its due date
- **WHEN** a voided invoice is past its due date
- **THEN** it shows only Void and is in no open or late figure
