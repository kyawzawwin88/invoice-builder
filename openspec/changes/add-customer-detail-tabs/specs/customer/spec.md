## ADDED Requirements

### Requirement: Customer detail tabs
The customer detail page SHALL show the header (name, status, alerts, Edit link and Archive, Unarchive and Delete controls) above a liquid glass tab set labelled "Customer sections" with the tabs Details, Contacts, Records, Invoices, Recurring Invoice, Notes, Tags, Payment behaviour and Portal in this order. Records SHALL be present only when the app supplies record kinds.

#### Scenario: Open the detail page
- **WHEN** the user opens a customer's detail page
- **THEN** the header is visible above the tabs and the Details tab is selected

#### Scenario: App without records
- **WHEN** the app supplies no record kinds
- **THEN** the tab set has no Records tab

#### Scenario: App without recurring invoices
- **WHEN** the app supplies no recurring invoice section
- **THEN** the Recurring Invoice tab shows "No recurring invoices for this customer yet."

### Requirement: Customer detail tab contents
Details SHALL hold the billing email, address, tax ID and validation, invoice defaults and default reminder schedule. Invoices SHALL hold the customer invoices and the statement panel. Payment behaviour SHALL hold payment insights and autopay. Recurring Invoice SHALL hold the app's recurring invoice section, or an empty state when the app has none.

#### Scenario: Invoices and statements together
- **WHEN** the user opens the Invoices tab
- **THEN** the customer invoices and the statement panel are shown

### Requirement: Customer detail default tab
The detail page SHALL select the tab of a section alert that is set in the query: `contacts=refused` selects Contacts, `notes=conflict` selects Notes and `tags=conflict` selects Tags. Otherwise it SHALL select Details. The limit and delete alerts are header alerts and SHALL NOT change the selected tab.

#### Scenario: Refused contact removal
- **WHEN** the page opens with `contacts=refused`
- **THEN** the Contacts tab is selected and its alert is visible

#### Scenario: Delete refused
- **WHEN** the page opens with `delete=refused`
- **THEN** the alert shows in the header and the Details tab is selected

### Requirement: Customer detail tabs keyboard and forms
The tabs SHALL follow the WAI-ARIA tabs pattern: Left, Right, Home and End move between tabs. Every panel SHALL stay mounted, so the forms in hidden tabs keep working. Data loading, server actions, authorization and workspace scoping SHALL be unchanged.

#### Scenario: Keyboard navigation
- **WHEN** the user focuses a tab and presses ArrowRight
- **THEN** the next tab is selected and focused

#### Scenario: Hidden panel stays mounted
- **WHEN** another tab is selected
- **THEN** the panels of the other tabs remain in the page and are hidden
