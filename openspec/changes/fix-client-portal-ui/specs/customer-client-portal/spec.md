## ADDED Requirements

### Requirement: Portal pages use the shared glass panel
The client portal and its invalid-link page SHALL each render inside one centered liquid glass panel from the shared app shell, in every app. They SHALL apply the saved theme and offer a skip link to the main content. They SHALL NOT show workspace navigation, the app switcher or breadcrumbs.

#### Scenario: Portal opened from the email
- **WHEN** a customer opens a valid portal link
- **THEN** the portal shows its content inside one centered glass panel, with one main landmark and no navigation landmark

#### Scenario: Invalid link
- **WHEN** a visitor opens an expired, revoked or unknown link
- **THEN** the invalid-link message shows inside the same centered glass panel as sign-in, and reveals nothing about the customer or workspace

### Requirement: Portal content is organized for reading
The portal SHALL show, in this order, a header with the customer name and a secondary sign-out button, the statement figures, the invoices, and the language choice. The invoices SHALL appear in one bounded card with right-aligned amounts, or as an empty state in that card when there are none.

#### Scenario: Customer with invoices
- **WHEN** a customer with issued invoices opens the portal
- **THEN** the customer name and sign-out button share the header, the statement figures come next, and the invoice table follows in one bounded card with its amount columns right-aligned

#### Scenario: Customer without invoices
- **WHEN** a customer without issued invoices opens the portal
- **THEN** the invoice card shows the empty message instead of a table

#### Scenario: Phone
- **WHEN** the portal is opened on a screen 390 px wide
- **THEN** each invoice stacks as a labelled card and the page does not scroll sideways
