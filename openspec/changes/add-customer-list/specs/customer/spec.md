## ADDED Requirements

### Requirement: Customer list
Each of the six apps SHALL show a signed-in user their customers at `/customers`, with each customer's name, billing email, outstanding amount, and last invoice. Only customers owned by the user in that app SHALL appear. A request without a valid session SHALL be redirected to `/login`.

#### Scenario: List own customers
- **WHEN** a signed-in user opens `/customers`
- **THEN** the page lists that user's customers in this app with name, billing email, outstanding amount, and last invoice
- **AND** customers owned by other users do not appear

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/customers`
- **THEN** it is redirected to `/login`

### Requirement: Outstanding amount and last invoice
The outstanding amount SHALL be the total of issued unpaid invoices, formatted in the customer's default currency. While no invoice can be issued, every customer SHALL show 0. The last invoice SHALL be the creation date of the customer's most recent invoice in that app, drafts included, or "No invoices" when there is none.

#### Scenario: Customer with invoices
- **WHEN** a customer has several invoices
- **THEN** the list shows the creation date of the most recent one

#### Scenario: Customer without invoices
- **WHEN** a customer has no invoice
- **THEN** the list shows "No invoices" and an outstanding amount of 0 in the customer's default currency

### Requirement: Search customers
The list SHALL filter by a search term held in the `q` query parameter, matching customers whose name or billing email contains the trimmed term, ignoring case.

#### Scenario: Match by name or email
- **WHEN** a user searches for a term that appears in a customer's name or billing email, in any letter case
- **THEN** only the matching customers are listed

#### Scenario: No results
- **WHEN** a search matches no customer
- **THEN** the page says no customers match the search and offers a way to clear it

### Requirement: Sort customers
The list SHALL sort by name, outstanding amount, or last invoice, in ascending or descending order, selected by the `sort` and `dir` query parameters. The default SHALL be name ascending, and invalid values SHALL fall back to the defaults. Ties SHALL be ordered by name. Customers without an invoice SHALL sort last when sorting by last invoice, in both directions.

#### Scenario: Sort by last invoice
- **WHEN** a user sorts by last invoice
- **THEN** customers are ordered by their most recent invoice date, and customers without an invoice come last in both directions

#### Scenario: Invalid sort values
- **WHEN** the query holds an unknown sort key or direction
- **THEN** the list is sorted by name ascending

### Requirement: Empty state
When the user has no customers, the list SHALL say so and link to `/customers/new`.

#### Scenario: No customers
- **WHEN** a signed-in user with no customers opens `/customers`
- **THEN** the page shows an empty state with a link to `/customers/new`

### Requirement: Responsive, accessible list
The list SHALL follow `DESIGN.md`: readable at narrow and wide widths with every field preserved, labeled controls, and the active sort exposed to assistive technology. The dashboard SHALL link to the list.

#### Scenario: Navigate to the list
- **WHEN** a signed-in user opens the dashboard
- **THEN** a "Customers" link leads to `/customers`
