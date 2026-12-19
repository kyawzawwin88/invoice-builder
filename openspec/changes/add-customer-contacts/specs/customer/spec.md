## ADDED Requirements

### Requirement: Customer contacts
A signed-in user SHALL be able to add, edit and remove contacts on a customer they own in the current app. Each contact SHALL have a name, an email and a role. The role SHALL be free text of 1 to 100 characters after trimming. The email SHALL pass the billing email validation and SHALL be unique among the customer's contacts, ignoring case. A customer saved before contacts existed SHALL have no contacts. A contact of another user's customer SHALL be treated as not found.

#### Scenario: Add a contact
- **WHEN** the user submits a name, a valid email and a role
- **THEN** the contact appears on the customer page

#### Scenario: Invalid or repeated contact
- **WHEN** the email is invalid, the role is empty or over 100 characters, or the email matches another contact's ignoring case
- **THEN** the contact is not saved and the field shows an error

#### Scenario: Edit and remove
- **WHEN** the user changes or removes a contact
- **THEN** the other contacts are unchanged

#### Scenario: Overlapping edits
- **WHEN** another change to the customer lands between a contact edit's read and write
- **THEN** the edit is refused with a message to try again, and nothing is lost

### Requirement: Default invoice email recipients
Each contact SHALL be To, CC or Not sent for invoice emails; it SHALL never be both. When a customer has contacts, at least one SHALL be To. An add, edit or removal that would break this SHALL be refused.

#### Scenario: Last To contact
- **WHEN** the user removes or changes the only To contact while other contacts remain
- **THEN** the change is refused and the contacts are unchanged
