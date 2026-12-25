## ADDED Requirements

### Requirement: Payment status
Every issued invoice SHALL show one payment status with a visible label: Unpaid when no payment is recorded, Partially paid when payments leave a remaining balance, and Paid when the amount is known and nothing is left to pay, or the invoice is stored as paid. The amount is known when the invoice has stored totals or line items. An issued invoice of unknown amount SHALL stay open and Unpaid unless it is stored as paid. A draft SHALL show Draft and no payment status.

#### Scenario: No payments
- **WHEN** an issued invoice with a total above zero has no recorded payments
- **THEN** it shows Unpaid

#### Scenario: Partial payment
- **WHEN** the recorded payments are above zero and below the issued total
- **THEN** it shows Partially paid

#### Scenario: Full payment
- **WHEN** a payment brings the remaining balance to zero, or the invoice is stored as paid without recorded payments
- **THEN** it shows Paid

#### Scenario: Known zero total
- **WHEN** an issued invoice has a known total of zero
- **THEN** it shows Paid

#### Scenario: Unknown amount
- **WHEN** an issued invoice has no snapshot, stored totals or line items and is not stored as paid
- **THEN** it shows Unpaid with any due-date flag, and stays in the open counts, statements and portal rows

### Requirement: Due-date flag
An issued invoice with a remaining balance SHALL also show Due soon from 7 UTC calendar days before its due date through the due date, and Overdue from the day after it. The flag SHALL follow the current date without a write to the invoice. Drafts and paid invoices SHALL have no flag.

#### Scenario: Due soon boundaries
- **WHEN** an unpaid invoice is due in 7 days, or today
- **THEN** it shows Due soon

#### Scenario: Not due yet
- **WHEN** an unpaid invoice is due in 8 days or more
- **THEN** it shows no due-date flag

#### Scenario: Overdue
- **WHEN** the due date of an unpaid or partially paid invoice was yesterday or earlier
- **THEN** it shows Overdue beside its payment status

#### Scenario: Settled after the due date
- **WHEN** an overdue invoice is paid in full
- **THEN** it shows Paid and no due-date flag

#### Scenario: No due date
- **WHEN** an open invoice has no due date
- **THEN** it keeps the due-soon or overdue status it was stored with, and otherwise shows no flag

### Requirement: Consistent status across views
The invoice list, the invoice detail page and the customer's Invoices tab SHALL show the same payment status and due-date flag for an invoice, in all six apps. The Overdue and Open invoices counts on the Invoices tab SHALL agree with them.

#### Scenario: Same invoice in each view
- **WHEN** a partially paid invoice is past its due date
- **THEN** each of the three views shows it as partially paid and overdue

### Requirement: Filter by payment and due status
The invoice list SHALL filter by Draft, Unpaid, Partially paid, Paid, Due soon or Overdue. An unknown status in the URL SHALL be ignored.

#### Scenario: Overdue filter
- **WHEN** the owner filters by Overdue
- **THEN** unpaid and partially paid invoices past their due date are listed, and no others

#### Scenario: Partially paid filter
- **WHEN** the owner filters by Partially paid
- **THEN** partially paid invoices are listed whether or not they are due
