## ADDED Requirements

### Requirement: Search the invoice list
The invoice list SHALL offer a search that keeps only invoices whose customer name or assigned invoice number contains the search text, ignoring case and surrounding spaces. The search text SHALL be limited to 100 characters. An empty search SHALL keep every invoice.

#### Scenario: Search by customer
- **WHEN** a user searches for part of a customer's name in any letter case
- **THEN** the list shows only that user's invoices for matching customers

#### Scenario: Search by invoice number
- **WHEN** a user searches for part of an assigned invoice number
- **THEN** the list shows the invoices whose number contains it
- **AND** an invoice without a number is matched only by its customer name

### Requirement: Filter the invoice list by status
The invoice list SHALL offer a filter for all statuses or exactly one existing invoice status, using the same labels as the status badges. The filter SHALL combine with the search, and the newest-date-first order SHALL stay the same.

#### Scenario: Filter by status
- **WHEN** a user selects Overdue
- **THEN** the list shows only overdue invoices, newest date first

#### Scenario: Combine search and status
- **WHEN** both a search and a status are active
- **THEN** the list shows only invoices that match both

### Requirement: Invoice list selection in the URL
The search SHALL be stored in the `q` query parameter and the status in the `status` query parameter of `/invoices`. The page SHALL show the selection from the URL in its controls. Changing one SHALL keep the other. Inactive values SHALL be omitted from links the page builds. An unknown `status` SHALL be treated as no status filter, and a repeated parameter SHALL use its first value.

#### Scenario: Reload or share a filtered list
- **WHEN** a signed-in user opens `/invoices?q=acme&status=overdue`
- **THEN** the list is filtered by both values and the controls show them

#### Scenario: Change one selection
- **WHEN** a user changes the status while a search is active, or searches while a status is active
- **THEN** the other selection stays in the URL and stays applied

#### Scenario: Unknown status
- **WHEN** the URL has a status that does not exist
- **THEN** the list is shown without a status filter

### Requirement: Show and clear invoice filters
When a search or status is active, the invoice list SHALL say how many of the user's invoices are shown and which filters apply, and SHALL offer one link to `/invoices` that clears them. When invoices exist but none match, the list SHALL say so and keep the controls available. The existing empty state SHALL appear only when the user has no invoices.

#### Scenario: Nothing matches
- **WHEN** a user has invoices but none match the active filters
- **THEN** the page says no invoices match, keeps the search and status controls, and offers to clear the filters

#### Scenario: Clear filters
- **WHEN** a user follows Clear filters
- **THEN** `/invoices` shows every invoice the user owns in this app
