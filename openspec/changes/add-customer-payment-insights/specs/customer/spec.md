## ADDED Requirements

### Requirement: Customer payment behaviour insights
The customer detail page SHALL show the customer's average days to pay and on-time rate, computed from the customer's fully paid invoices that have an issue date, a due date and a paid date. Days to pay SHALL be the paid date minus the issue date in whole days. An invoice SHALL be on time when its paid date is on or before its due date, and the on-time rate SHALL be on-time paid invoices divided by paid invoices.

#### Scenario: Metrics shown
- **WHEN** a customer has three paid invoices with days to pay 10, 20 and 30, two of them on time
- **THEN** the detail page shows an average of 20 days and an on-time rate of 67%

#### Scenario: Not enough data
- **WHEN** a customer has fewer than 3 paid invoices with all three dates
- **THEN** the detail page shows "Not enough data" instead of the metrics

### Requirement: Insights use only the user's own data
Only the user's own workspace and app invoices SHALL count. Draft and void invoices SHALL NOT count.

#### Scenario: Scoped to the workspace
- **WHEN** another user or another app holds paid invoices for a customer with the same id
- **THEN** they are not counted

#### Scenario: Drafts excluded
- **WHEN** a customer has draft invoices
- **THEN** they are not counted as paid or open

### Requirement: Late-payer rule
A customer SHALL be flagged as a late payer when it has at least 3 paid invoices (`MIN_PAID_INVOICES`) and an on-time rate below 50% (`LATE_ON_TIME_RATE`), or when it has an open invoice (due soon or overdue) more than 30 days past its due date (`SEVERELY_OVERDUE_DAYS`). The flag SHALL show on the customer detail page and on the customer list. The list flags SHALL be computed from one owner-scoped query.

#### Scenario: Low on-time rate
- **WHEN** a customer has 4 paid invoices and 1 was on time
- **THEN** the customer is flagged as a late payer

#### Scenario: Severely overdue invoice
- **WHEN** a customer has an open invoice due 31 days ago
- **THEN** the customer is flagged as a late payer even with fewer than 3 paid invoices

#### Scenario: Exactly on the limits
- **WHEN** a customer has an on-time rate of exactly 50% or an open invoice due exactly 30 days ago
- **THEN** that condition does not flag the customer

### Requirement: Payment date recorded
An invoice SHALL record a nullable `paidAt` that is set when it becomes paid and cleared when it leaves paid. Existing invoices without the date SHALL stay valid and SHALL be excluded from the metrics.

#### Scenario: Paid then reopened
- **WHEN** an invoice becomes paid and later returns to overdue
- **THEN** `paidAt` is set on the first change and cleared on the second
