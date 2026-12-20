## ADDED Requirements

### Requirement: Sortable table column headers
A data table SHALL sort through its column headers. A sortable header SHALL be a `th` containing a link to the list sorted by that column. The sorted column's header SHALL show a direction icon in the same cell, aligned to the end of the cell, SHALL set `aria-sort` to `ascending` or `descending`, and SHALL announce the direction to screen readers. Other headers SHALL show no icon and no `aria-sort`. DESIGN.md SHALL state this rule.

#### Scenario: Active column
- **WHEN** a table is sorted by a column
- **THEN** that column header shows the direction icon at the end of its cell and has the matching `aria-sort`

#### Scenario: Inactive column
- **WHEN** a column is not the sorted one
- **THEN** its header has a link, no icon and no `aria-sort`

#### Scenario: Narrow screen
- **WHEN** the viewport is 640 px or narrower and rows stack as cards
- **THEN** the header row stays visible as a wrapping "Sort by" bar, every sort link keeps a visible, focusable, touch-sized target, and only headers without a sort link are hidden

#### Scenario: Narrow screen without sortable headers
- **WHEN** the viewport is 640 px or narrower and a table has no sortable header
- **THEN** its whole header row stays hidden and no "Sort by" label shows
