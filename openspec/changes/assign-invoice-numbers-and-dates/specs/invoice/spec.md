## ADDED Requirements

### Requirement: Invoice number assignment
The server SHALL assign a number to a stored draft only when the issuance check succeeds, scoped to its owner. A number SHALL be unique for its owner within the app, enforced by the database, and SHALL NOT be reused or changed. The sequence MAY have gaps when a request fails or loses a race. Invoices without a number SHALL remain valid without migration.

#### Scenario: Ready draft
- **WHEN** an owner's first ready draft is assigned
- **THEN** it is stored and returned with number INV-0001, an issue date and a due date, and stays a draft

#### Scenario: Concurrent drafts
- **WHEN** many drafts of one owner are assigned at the same time
- **THEN** every draft gets a different number

#### Scenario: Repeated or racing calls
- **WHEN** one draft is assigned more than once, one after another or at the same time
- **THEN** every successful call returns the same number and dates

#### Scenario: Refused
- **WHEN** the draft is incomplete or not a draft, or the id is unknown or another owner's
- **THEN** the issuance check's reason is returned, nothing is written and no number is consumed

#### Scenario: Numbered draft made incomplete
- **WHEN** a numbered draft is edited so that it is incomplete and assigned again
- **THEN** it is refused as incomplete and its number and dates are unchanged

#### Scenario: Edited while being assigned
- **WHEN** the draft changes between the check and the write
- **THEN** the changed draft is checked again before it is numbered

### Requirement: Number format and scope
Numbers SHALL be `INV-` followed by the sequence padded to at least 4 digits, starting at 1, and SHALL NOT be truncated past 9999. Each owner within an app SHALL have an independent sequence.

#### Scenario: Another owner
- **WHEN** two owners each assign their first draft
- **THEN** both get INV-0001

#### Scenario: Past four digits
- **WHEN** the next sequence is 10000
- **THEN** the number is INV-10000

### Requirement: Issue date and due date
The issue date SHALL be the server time of the assignment. The due date SHALL be the issue date plus the stored payment terms in UTC calendar days, with 0 meaning the same day. A later edit of a numbered draft SHALL keep the number and issue date and SHALL recalculate the due date from the issue date and the saved payment terms in the same update as the edit. An edit of an unnumbered draft SHALL write no number or date.

#### Scenario: Calendar boundaries
- **WHEN** the terms cross a month, year or leap day
- **THEN** the due date is that many UTC calendar days after the issue date

#### Scenario: Terms edited after assignment
- **WHEN** a numbered draft is saved with different payment terms
- **THEN** its due date follows the new terms and its number and issue date are unchanged

#### Scenario: Values are stored literally
- **WHEN** a draft is saved with text that starts with `$`
- **THEN** that text is stored as written

### Requirement: Assigned values are shown
The invoice list, its search and the detail page SHALL show the assigned number and dates.

#### Scenario: After assignment
- **WHEN** a draft has been assigned
- **THEN** the list shows its number and issue date, search by number finds it, and the detail page shows its number, issue date and due date
