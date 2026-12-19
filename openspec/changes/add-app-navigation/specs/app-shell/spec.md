## ADDED Requirements

### Requirement: Persistent side navigation
Every authenticated page in each of the six apps SHALL render a left navigation bar from the shared `@invoice-builder/nextjs-app-shell` package. The bar SHALL be a `<nav>` landmark with an accessible name and SHALL contain a Customer link, an Invoice link, and a Logout control. The item for the current section SHALL carry `aria-current="page"` and a distinct visual state. Login and register pages SHALL NOT render the bar.

#### Scenario: Navigation is shown on authenticated pages
- **WHEN** a signed-in user opens `/customers` or `/invoices/new` in any app
- **THEN** a `Workspace` navigation landmark lists Customer, Invoice, and Logout
- **AND** the item for the current section has `aria-current="page"`

#### Scenario: Navigation is absent before sign-in
- **WHEN** `/login` or `/register` is opened
- **THEN** no side navigation is rendered

#### Scenario: Logout ends the session
- **WHEN** the user activates Logout
- **THEN** the app's sign-out action runs, the session ends, and the user is returned to the login page

#### Scenario: Small screens stay usable
- **WHEN** the viewport is 640px wide or narrower
- **THEN** the navigation is stacked above the page content and each item remains reachable by keyboard
