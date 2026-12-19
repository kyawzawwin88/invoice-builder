## ADDED Requirements

### Requirement: Customer notes
A signed-in user SHALL be able to add, edit and remove free-text notes on a customer they own in the current app. A note SHALL be 1 to 2000 characters after trimming, and SHALL record when it was created and last changed. A customer saved before notes existed SHALL have none. A note of another user's customer SHALL be treated as not found.

#### Scenario: Add a note
- **WHEN** the user submits note text
- **THEN** the note appears on the customer page with its date

#### Scenario: Empty or long note
- **WHEN** the text is empty, only whitespace, or over 2000 characters
- **THEN** the note is not saved and an error is shown

#### Scenario: Edit and remove
- **WHEN** the user changes or removes a note
- **THEN** the other notes are unchanged

#### Scenario: Overlapping edits
- **WHEN** another change to the customer lands between a note change's read and write
- **THEN** the change is refused with a message to try again, and nothing is lost

### Requirement: Customer tags
A signed-in user SHALL be able to add and remove tags on a customer they own in the current app. A tag SHALL be 1 to 40 characters after trimming. A customer SHALL NOT have two tags that match ignoring case; the first spelling is kept. Tags already on the user's customers in the current app SHALL be offered as suggestions when adding a tag.

#### Scenario: Add a tag
- **WHEN** the user submits a tag
- **THEN** the tag appears on the customer page

#### Scenario: Empty, long or repeated tag
- **WHEN** the tag is empty, over 40 characters, or matches an existing tag of the customer ignoring case
- **THEN** the tag is not saved and an error is shown

#### Scenario: Remove a tag
- **WHEN** the user removes a tag
- **THEN** the customer's other tags are unchanged

### Requirement: Filter customers by tag
The customer list SHALL be filterable by one tag, matched ignoring case. The filter SHALL combine with search, sort and the archived toggle, and SHALL be kept in the list URL.

#### Scenario: Filter
- **WHEN** the user filters by a tag
- **THEN** only customers with that tag, in any case, are listed

#### Scenario: Combined with search
- **WHEN** the user filters by a tag and searches
- **THEN** only customers matching both are listed

#### Scenario: No match
- **WHEN** no customer has the tag
- **THEN** the list says so and offers to clear the filter

### Requirement: Notes and tags are internal
Notes and tags SHALL NOT appear on an invoice, in an invoice email, in a PDF request or in any other payload sent to or shown to a client. The customer data an invoice or email reads SHALL NOT include them.

#### Scenario: Invoice and email data
- **WHEN** a customer has notes and tags and an invoice or invoice email reads the customer
- **THEN** the data read contains neither
