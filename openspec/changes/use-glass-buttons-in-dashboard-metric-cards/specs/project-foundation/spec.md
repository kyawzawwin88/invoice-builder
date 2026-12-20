## ADDED Requirements

### Requirement: Dashboard actions are glass Buttons in metric cards
This supersedes the plain-link row of "Dashboard quick actions" in `add-dashboard-metric-cards`. `/dashboard` SHALL show New customer and New invoice as liquid glass Buttons (the shared `GlassButton`), each inside its metric card: New customer in the Customers card and New invoice in the Invoices card. There SHALL be no separate row of quick-action links. The same SHALL hold in every app that renders the shared dashboard, in light and dark themes, with no new design tokens.

#### Scenario: Actions sit in their cards
- **WHEN** `/dashboard` is shown
- **THEN** the Customers card contains a glass Button link "New customer" to `/customers/new`
- **AND** the Invoices card contains a glass Button link "New invoice" to `/invoices/new`
- **AND** neither action appears outside its card

#### Scenario: No nested interactive elements
- **WHEN** a metric card has an action
- **THEN** the metric link (label and count) and the action are sibling links
- **AND** no link or button is nested inside another

#### Scenario: Keyboard access
- **WHEN** a user tabs through the dashboard
- **THEN** the metric link and the action each receive focus in order, with a visible focus indicator and their visible names as accessible names
