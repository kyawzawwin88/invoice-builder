## ADDED Requirements

### Requirement: Left nav items are liquid glass Buttons
Every clickable item in the shared left nav (Customer, Invoice, Logout) SHALL render as a liquid glass Button: a `@liqui-design/glass` surface around the control. Customer and Invoice SHALL be real links (`<a href>`), and Logout a submit `<button>` inside the app's `signOut` form. Styling SHALL use `--lq-*` glass tokens only, in all six apps.

#### Scenario: Items render as glass Buttons
- **WHEN** the left nav renders
- **THEN** Customer and Invoice are links to `/customers` and `/invoices/new`, Logout is a submit button, and each sits in a glass surface

#### Scenario: Current page
- **WHEN** the page belongs to the Customer or Invoice section
- **THEN** that link has `aria-current="page"` and the selected `--lq-highlight` state, and no other item does

### Requirement: Glass nav buttons stay accessible
Nav buttons SHALL be keyboard operable, show a visible `--lq-accent` focus ring, and keep 4.5:1 text contrast in light (solid white nav) and dark themes. Below 768 px they SHALL stay in the stacked nav.

#### Scenario: Keyboard focus
- **WHEN** a nav button receives keyboard focus
- **THEN** a 3 px `--lq-accent` ring is visible
