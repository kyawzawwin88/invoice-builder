## ADDED Requirements

### Requirement: Guarded draft invoice editor
Each of the six apps SHALL let a signed-in user create a draft invoice at `/invoices/new` and edit their own draft at `/invoices/[id]/edit`. A draft holds the selected customer, currency, payment terms, and billing address, and is stored in the app's own database with the user's id as owner.

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/invoices/new` or `/invoices/[id]/edit`, or submits the editor
- **THEN** it is redirected to `/login` and nothing is stored

#### Scenario: Save and reload
- **WHEN** a signed-in user saves a valid draft
- **THEN** the draft is stored with the user's id as owner and the user lands on its edit page, which shows the saved values

#### Scenario: Another user's or unknown draft
- **WHEN** the id in the edit route is malformed, matches no draft, or belongs to another user
- **THEN** the response is 404

### Requirement: Pick an existing customer
The editor SHALL show a picker listing the signed-in user's customers stored by the same app, ordered by name.

#### Scenario: Picker lists own customers
- **WHEN** a signed-in user opens the editor
- **THEN** the picker lists every customer that user created in this app
- **AND** it lists no customer of another user or of another app

### Requirement: Prefill from the selected customer
Selecting a customer SHALL set the invoice's currency, payment terms, and billing address to that customer's default currency, default payment terms, and billing address. The values SHALL be copied onto the invoice and stay editable, and later edits to the customer SHALL NOT change existing drafts.

#### Scenario: Pick a customer
- **WHEN** the user selects a customer in the picker
- **THEN** currency, payment terms, and billing address show that customer's values

#### Scenario: Edit after prefill
- **WHEN** the user changes a prefilled value
- **THEN** the changed value is kept and saved with the draft

### Requirement: Add a customer from the editor
The editor SHALL offer "Add new customer", which creates a customer through the existing customer service with the same validation and field errors as the customer form, without navigating away. Unsaved invoice field values SHALL be kept. A successful add SHALL select the new customer and apply its defaults to the invoice.

#### Scenario: Successful inline add
- **WHEN** the user submits valid customer details in the editor
- **THEN** the customer is stored for the signed-in user
- **AND** the page does not navigate
- **AND** the new customer is selected on the invoice and its currency, payment terms, and billing address are applied

#### Scenario: Invalid inline add
- **WHEN** the user submits invalid customer details in the editor
- **THEN** the same field errors as on `/customers/new` are shown, no customer is stored, and the invoice fields keep their values

### Requirement: Draft field rules
The system SHALL trim every value and enforce these rules in the service layer: a customer is required; currency is one of the supported currencies; payment terms are a whole number of days from 0 to 365; billing address is required and at most 1000 characters. Invalid input SHALL store nothing and return an error beside each failing field.

#### Scenario: Missing customer and address
- **WHEN** a draft is saved without a customer or billing address
- **THEN** an error is returned for each and nothing is stored

### Requirement: Customer ownership on drafts
Creating or updating a draft SHALL accept only a customer owned by the signed-in user in the same app. The check SHALL run on the server for every create and update, reject with a `customerId` field error, and store nothing.

#### Scenario: Another user's customer
- **WHEN** a signed-in user submits the editor with the id of a customer owned by another user, or one that does not exist
- **THEN** the response carries a `customerId` field error
- **AND** no draft is created or changed
