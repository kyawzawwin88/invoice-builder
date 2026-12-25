## ADDED Requirements

### Requirement: Payment history
The invoice detail page SHALL show a read-only **Payments** section on every invoice that is neither a draft nor void, in all six apps. It SHALL list each recorded payment's date, reference and amount, by payment date with the newest first, and for the same date with the last recorded first.

#### Scenario: Several payments
- **WHEN** the owner opens an invoice with several recorded payments
- **THEN** every payment is listed once with its date, reference and amount, newest first

#### Scenario: No payments yet
- **WHEN** the owner opens an unpaid invoice without recorded payments
- **THEN** the section says that no payments are recorded, and shows zero paid and the full total remaining

#### Scenario: Draft or void
- **WHEN** the owner opens a draft or a void invoice
- **THEN** there is no Payments section

### Requirement: Total paid and remaining balance
The Payments section SHALL show the total paid and the remaining balance in the currency and precision of the issued invoice. The remaining balance SHALL follow the same rule as recording a payment, and the total paid plus the remaining balance SHALL equal the issued total.

#### Scenario: Partial payment
- **WHEN** payments below the issued total are recorded
- **THEN** the total paid is their sum and the remaining balance is the issued total minus that sum

#### Scenario: Full payment
- **WHEN** the recorded payments equal the issued total
- **THEN** the total paid is the issued total, the remaining balance is zero, and the payments stay listed

#### Scenario: After recording a payment
- **WHEN** the owner records a payment on the page
- **THEN** the refreshed section includes it in the list and in both amounts

#### Scenario: Marked paid without recorded payments
- **WHEN** an invoice is stored as paid and has no recorded payments
- **THEN** the total paid is the issued total, the remaining balance is zero, and the section says that it was marked as paid without recorded payments

#### Scenario: Zero-decimal currency
- **WHEN** the invoice was issued in JPY
- **THEN** the payments and both amounts are shown without decimal places
