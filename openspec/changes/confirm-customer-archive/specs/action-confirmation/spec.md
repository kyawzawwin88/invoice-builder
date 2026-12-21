## ADDED Requirements

### Requirement: Confirm archiving a customer
Each of the six apps SHALL ask the user to confirm, in the shared liquid glass Alert Dialog, before the Archive action on the customer detail page archives the customer. The dialog SHALL name the action and the customer, offer an Archive confirm button and a Cancel button, move focus into the dialog, and close on Escape as Cancel.

#### Scenario: Cancel archiving
- **WHEN** a user presses Archive on an active customer's detail page, then presses Cancel or Escape
- **THEN** the dialog closes, the customer stays active, and no server action runs

#### Scenario: Confirm archiving
- **WHEN** a user presses Archive on an active customer's detail page and confirms in the dialog
- **THEN** the existing archive action runs once and the customer is archived as before

#### Scenario: Unarchive unchanged
- **WHEN** a user presses Unarchive on an archived customer's detail page
- **THEN** the customer is unarchived without a confirmation dialog, as before
