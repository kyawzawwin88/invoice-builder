## ADDED Requirements

### Requirement: Confirm with a liquid glass Alert Dialog
Each of the six apps SHALL ask the user to confirm, in the shared liquid glass Alert Dialog built from the stock liqui component, before it runs any remove or delete action, any action that sends an email, or any action that generates a statement. The dialog SHALL name the action and its target, offer a confirm button and a Cancel button, move focus into the dialog, and close on Escape as Cancel. No app SHALL use `window.confirm` or another browser dialog for confirmation.

#### Scenario: Cancel a removal
- **WHEN** a user presses Remove on a contact, note, tag, customer record, invoice line item or customer, then presses Cancel or Escape
- **THEN** the dialog closes, the item remains, and no server action runs

#### Scenario: Confirm a removal
- **WHEN** a user presses Remove on an item and confirms in the dialog
- **THEN** the existing remove action runs once and behaves as before, including any Undo message

#### Scenario: Confirm sending an email
- **WHEN** a user presses a send-email action for an invoice, a statement or a client portal link
- **THEN** the dialog names the recipient when the page knows it, and the email is sent only after the user confirms

#### Scenario: Confirm generating a statement
- **WHEN** a user presses Generate statement or Generate new statement
- **THEN** no statement is requested until the user confirms, and Cancel leaves the panel unchanged

#### Scenario: Discard unsaved changes
- **WHEN** a list-detail form has unsaved changes and the user selects another item or removes an item
- **THEN** the Alert Dialog asks to discard the changes instead of a browser dialog
