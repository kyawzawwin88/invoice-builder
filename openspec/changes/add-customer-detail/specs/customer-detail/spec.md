## ADDED Requirements

### Requirement: Customer detail page
Each of the six apps SHALL show a signed-in user one of their customers at `/customers/[id]`, with the customer's saved details and a link to edit them. A customer that does not exist or is owned by another user or app SHALL return the not-found page. A request without a valid session SHALL be redirected to `/login`.

#### Scenario: Open a customer from the list
- **WHEN** a signed-in user selects a customer name in `/customers`
- **THEN** `/customers/[id]` shows that customer's saved details and an "Edit" link to `/customers/[id]/edit`

#### Scenario: Another user's customer
- **WHEN** a signed-in user opens `/customers/[id]` for a customer they do not own
- **THEN** the not-found page is shown and no customer data is disclosed

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/customers/[id]`
- **THEN** it is redirected to `/login`

### Requirement: Customer invoices
The page SHALL list that customer's invoices in that app, owned by the user, newest first, with each invoice's status and creation date. When there are none, the page SHALL say so.

#### Scenario: Customer with invoices
- **WHEN** the customer has invoices
- **THEN** each invoice is listed with its status label, newest first

#### Scenario: Customer without invoices
- **WHEN** the customer has no invoices
- **THEN** the page shows "No invoices yet"

### Requirement: Outstanding and overdue totals
The page SHALL show total outstanding (issued unpaid invoices) and total overdue (issued unpaid invoices past due), formatted in the customer's default currency, and both SHALL equal the sums over the listed invoices. Draft invoices SHALL count toward neither.

#### Scenario: Only draft invoices
- **WHEN** every listed invoice is a draft
- **THEN** outstanding and overdue both show 0 in the customer's currency

### Requirement: Status colors
Invoice status badges SHALL pair a visible label with the DESIGN.md status tone: Paid uses Success, Due soon uses Warning, Overdue uses Critical, and Draft uses a neutral tone.

#### Scenario: Draft badge
- **WHEN** a draft invoice is listed
- **THEN** its badge reads "Draft" with the neutral tone

### Requirement: Responsive, accessible page
The page SHALL follow DESIGN.md layout and accessibility rules, keep status, date, and amount readable on small screens, and keep keyboard focus visible.

#### Scenario: Keyboard navigation
- **WHEN** a keyboard user tabs through the page
- **THEN** the Edit link and invoice links receive visible focus
