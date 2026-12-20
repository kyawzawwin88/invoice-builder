## ADDED Requirements

### Requirement: Filter the customer list to late payers
The customer list SHALL offer a late payer filter showing how many visible customers are late payers, when there is at least one or the filter is active. The filter SHALL combine with search, tag, sort and the archived view, and the CSV export SHALL contain the same customers as the filtered list.

#### Scenario: Show late payers
- **WHEN** a user selects **Late payers**
- **THEN** the list shows only customers flagged as late payers

#### Scenario: Export late payers
- **WHEN** a user exports while the late payer filter is active
- **THEN** the export contains only late payers

### Requirement: Show and clear active filters
When a search, tag or late payer filter is active, the customer list SHALL say how many customers are shown and which filters apply, and SHALL offer one link that clears them while keeping the sort and archived view. A new search SHALL keep the active tag and late payer filters.

#### Scenario: Clear filters
- **WHEN** a user selects **Clear filters**
- **THEN** the list shows every customer in the current sort order
