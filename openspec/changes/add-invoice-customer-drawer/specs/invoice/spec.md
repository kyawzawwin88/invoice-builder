## ADDED Requirements

### Requirement: Add a customer from the invoice form in a Drawer
Clicking "Add new customer" in the invoice form SHALL open the new customer form in a liquid glass Drawer, outside the invoice form element. Saving a customer SHALL close the Drawer, add the customer to the picker and select it with its invoice defaults. Closing the Drawer without saving SHALL discard the unsaved customer form without confirmation and return focus to the "Add new customer" button.

#### Scenario: Open the customer form
- **WHEN** the user clicks "Add new customer"
- **THEN** the new customer form shows inside a Drawer and not inline

#### Scenario: Save a new customer
- **WHEN** the user saves the new customer form in the Drawer
- **THEN** the Drawer closes and the new customer is selected on the invoice

#### Scenario: Cancel
- **WHEN** the user presses Escape or the close button
- **THEN** the Drawer closes, the unsaved customer form is discarded and focus returns to "Add new customer"

### Requirement: Invoice form behaviour is unchanged
Customer validation and errors, duplicate handling, workspace scoping and authorization, and invoice form state and submission SHALL behave as before.

#### Scenario: Invoice values survive adding a customer
- **WHEN** the user edits invoice fields and then adds a customer in the Drawer
- **THEN** the invoice fields keep their values except those copied from the new customer's defaults
