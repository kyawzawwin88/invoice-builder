## ADDED Requirements

### Requirement: Glass action toolbar on data tables
Every data table rendered with the shared `ListTable` SHALL render its action links inside a shared liquid glass action toolbar in the table header. The toolbar SHALL have `role="toolbar"` and an accessible name, SHALL move focus between its items with the arrow keys, and SHALL use only existing `--lq-*` and `--ib-*` tokens. Items SHALL keep a visible focus ring, 4.5:1 text contrast, and a 3:1 boundary contrast in light and dark themes. DESIGN.md SHALL state this rule for all data tables.

#### Scenario: Customer list actions are in the toolbar
- **WHEN** a signed-in user opens `/customers`
- **THEN** **New customer** is inside an element with `role="toolbar"` named "Customers actions", inside the `ListTable` header

#### Scenario: Keyboard navigation
- **WHEN** focus is on an action link and the user presses the right arrow key
- **THEN** focus moves to the next action link in the toolbar

#### Scenario: No actions
- **WHEN** a `ListTable` has no actions
- **THEN** no toolbar is rendered
