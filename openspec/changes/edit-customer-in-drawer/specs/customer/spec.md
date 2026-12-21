## ADDED Requirements

### Requirement: Edit a customer in a drawer
The customer page SHALL edit the customer's own fields in a drawer, without the content of the page's other tabs.

#### Scenario: Saved
- **WHEN** the user saves valid changes
- **THEN** the drawer closes, the page shows the new values without a reload, and a message confirms the save

#### Scenario: Unsaved changes
- **WHEN** the user closes the drawer with unsaved changes
- **THEN** the page asks before discarding them

#### Scenario: Old edit address
- **WHEN** the user opens `/customers/[id]/edit`
- **THEN** the customer page opens with the drawer open
