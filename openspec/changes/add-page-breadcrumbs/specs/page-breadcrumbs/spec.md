## ADDED Requirements

### Requirement: Breadcrumb on authenticated pages
The shared app shell SHALL render a breadcrumb trail at the top of the main content on every authenticated page of all six apps, derived from the current route. The root crumb SHALL be "Dashboard". Segment labels SHALL come from a static map in the shared package, and a dynamic segment SHALL show the label "Details". The shell SHALL NOT render a breadcrumb on public pages (login, register, select-app, portal).

#### Scenario: Customer edit page
- **WHEN** a signed-in user opens `/customers/abc/edit`
- **THEN** the trail reads Dashboard, Customers, Details, Edit

#### Scenario: Dashboard
- **WHEN** a signed-in user opens `/dashboard`
- **THEN** the trail shows only the current crumb "Dashboard"

#### Scenario: Public page
- **WHEN** a visitor opens the login page
- **THEN** no breadcrumb is rendered

### Requirement: Breadcrumb omits segments without a page
A route segment that has no page of its own (such as `/invoices` and invoice ids) SHALL be omitted from the trail, so every link points to a real ancestor page.

#### Scenario: Segment without a page
- **WHEN** a signed-in user opens `/invoices/i1/edit`
- **THEN** the trail reads Dashboard, Edit, with no Invoices or id crumb

### Requirement: Breadcrumb navigation and accessibility
The breadcrumb SHALL be a `<nav aria-label="Breadcrumb">` containing an ordered list. Every crumb except the last SHALL link to its ancestor route. The last crumb SHALL be plain text with `aria-current="page"`. Links SHALL be keyboard focusable with a visible focus ring. The trail SHALL use the DESIGN.md glass tokens in light and dark themes.

#### Scenario: Ancestor link
- **WHEN** the user activates the Customers crumb on a customer detail page
- **THEN** the browser navigates to `/customers`

#### Scenario: Current page crumb
- **WHEN** the trail renders
- **THEN** the last crumb is not a link and has `aria-current="page"`
