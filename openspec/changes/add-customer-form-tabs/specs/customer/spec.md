## ADDED Requirements

### Requirement: Edit customer form tabs
The edit customer page SHALL show the identity fields above a liquid glass tab set with five tabs in this order: Invoice, Recurring Invoice, Notes, Tags, Payment behaviour. Invoice SHALL hold the invoice defaults. Recurring Invoice SHALL hold the app's recurring invoice form, or an empty state when the app has none.

#### Scenario: Open the edit page
- **WHEN** the user opens a customer's edit page
- **THEN** the Invoice tab is selected and the identity fields are visible above the tabs

### Requirement: Edit customer tab contents and saving
Notes and Tags SHALL hold the notes and tags sections. Payment behaviour SHALL hold the reminder schedule, payment insights and autopay. One save SHALL submit the fields of every tab, and validation messages, the duplicate confirmation and the tax ID check SHALL behave as before.

#### Scenario: Save with fields in a hidden tab
- **WHEN** the user changes the reminder schedule, opens another tab and saves
- **THEN** the new reminder schedule is saved

#### Scenario: Error in a tab
- **WHEN** a save is rejected for a field inside a tab
- **THEN** the first tab holding a field with an error is selected and the error shows beside the field
