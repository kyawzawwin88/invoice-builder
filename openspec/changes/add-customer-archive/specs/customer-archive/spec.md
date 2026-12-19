## ADDED Requirements

### Requirement: Archive and unarchive a customer
A signed-in user SHALL be able to archive an active customer they own and unarchive an archived customer they own, in each of the six apps.

#### Scenario: Archive a customer
- **WHEN** the owner chooses "Archive" on an active customer's detail page
- **THEN** the customer is stored as archived and the detail page shows an "Archived" status and an "Unarchive" action

#### Scenario: Unarchive a customer
- **WHEN** the owner chooses "Unarchive" on an archived customer's detail page
- **THEN** the customer becomes active and appears again in the default list and the invoice picker

#### Scenario: Other users cannot archive
- **WHEN** a user tries to archive or unarchive a customer they do not own
- **THEN** the request is refused and the customer is unchanged

### Requirement: Archived customers are hidden by default
Archived customers SHALL NOT appear in the `/customers` list or in the invoice editor's customer picker unless the user asks to see them.

#### Scenario: Default customer list
- **WHEN** the owner opens `/customers` without the archived option
- **THEN** only active customers are listed

#### Scenario: Invoice picker
- **WHEN** the owner opens the customer picker in the invoice editor
- **THEN** archived customers are not offered for selection

### Requirement: View archived customers
A user SHALL be able to choose to view archived customers in the customer list.

#### Scenario: Show archived
- **WHEN** the owner turns on "Show archived" in `/customers`
- **THEN** archived customers are listed with an "Archived" marker, and search and sort still apply

### Requirement: No hard delete when invoices exist
The system SHALL refuse to hard delete a customer that has one or more invoices in that app.

#### Scenario: Delete refused
- **WHEN** a delete request is made for a customer with at least one invoice
- **THEN** the server refuses the request, the customer remains stored, and the user is told to archive instead

#### Scenario: Delete allowed without invoices
- **WHEN** the owner deletes a customer that has no invoices
- **THEN** the customer is removed

### Requirement: Invoices stay intact for archived customers
Archiving SHALL NOT change or hide existing invoices for the customer.

#### Scenario: Invoices remain viewable
- **WHEN** a customer with invoices is archived
- **THEN** each invoice is unchanged, still opens in the invoice editor with that customer shown, and still appears on the customer's detail page
