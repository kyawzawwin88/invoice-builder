## ADDED Requirements

### Requirement: Select the customer's approved records on a draft
In an app that configures a record selection, the invoice editor SHALL list only the signed-in owner's selectable records of the chosen customer, in a labelled, keyboard-accessible group of checkboxes. The user SHALL be able to select and clear one or more, and the selection SHALL persist with the draft. In the Recruitment app the records are timesheets with status Approved, shown with their period and hours.

#### Scenario: Save and reopen
- **WHEN** a user selects timesheets, saves and reopens the draft
- **THEN** the same timesheets are selected

#### Scenario: Only approved records of this customer
- **WHEN** the customer has pending timesheets, or another customer or owner has approved ones
- **THEN** they are not listed

#### Scenario: Nothing to select
- **WHEN** the customer has no approved timesheets
- **THEN** the card says so

#### Scenario: Customer changes
- **WHEN** the invoice customer is changed, cleared or added from the drawer
- **THEN** the previous selection is cleared and the new customer's timesheets are listed

#### Scenario: Draft without a selection
- **WHEN** a draft saved before this change is opened and saved
- **THEN** it loads and saves with an empty selection

### Requirement: The server checks every submitted record
On create and update the server SHALL accept an id only when it is a selectable record of the invoice customer and the signed-in owner. Otherwise nothing SHALL be saved, an error SHALL be announced in the selection card, and the entered values and selection SHALL remain.

#### Scenario: Tampered selection
- **WHEN** a submitted id is unapproved, of another customer or owner, unknown or malformed
- **THEN** the draft is not saved

#### Scenario: App without a selection
- **WHEN** an app without a configured selection receives a record id
- **THEN** the draft is not saved

### Requirement: A selection that became invalid leaves the draft openable
Opening a draft SHALL NOT fail or change the stored selection when a selected record is no longer selectable. The editor SHALL show a notice and SHALL NOT submit that id.

#### Scenario: Unapproved after selection
- **WHEN** a selected timesheet is unapproved or removed and the draft is reopened
- **THEN** the draft opens with a notice and the next save leaves it out
