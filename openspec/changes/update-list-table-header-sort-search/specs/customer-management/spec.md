## ADDED Requirements

### Requirement: Sort the customer list by column header
The customer list SHALL sort through its Name, Outstanding and Last invoice column headers and SHALL NOT render a separate sort link bar. The first click on a header SHALL sort ascending, and a click on the sorted header SHALL flip the direction. The Email header SHALL NOT be sortable.

#### Scenario: Click a header
- **WHEN** a user opens `/customers` and clicks the **Outstanding** header
- **THEN** the list is sorted by outstanding amount ascending and the header shows the ascending icon

#### Scenario: Flip direction
- **WHEN** the list is sorted by Name ascending and the user clicks the **Name** header
- **THEN** the list is sorted by name descending

#### Scenario: No sort bar
- **WHEN** a user opens `/customers`
- **THEN** no "Sort by" bar is shown

### Requirement: One customer search box
The customer list SHALL have exactly one search input. It SHALL match customers whose name, billing email or any tag contains the term, ignoring case.

#### Scenario: Search by tag
- **WHEN** a user searches for a term equal to an existing tag
- **THEN** the list shows the customers that have that tag

#### Scenario: Search by name
- **WHEN** a user searches for part of a customer name
- **THEN** the list shows the customers whose name contains it
