## ADDED Requirements

### Requirement: Customer default tax rate, language and reminder schedule
A customer SHALL carry an optional default tax rate, language and reminder schedule that a user can set, change and clear on the customer form.

#### Scenario: Set defaults
- **WHEN** a user saves a customer with a tax rate of 7.5, language `en` and reminder schedule `after-7`
- **THEN** the customer is saved with those defaults and its detail page shows them

#### Scenario: Leave defaults unset
- **WHEN** a user saves a customer with blank tax rate, language and reminder schedule
- **THEN** the customer is saved with no defaults and existing invoice behaviour is unchanged

#### Scenario: Invalid tax rate
- **WHEN** a user submits a tax rate below 0, above 100, with more than 2 decimals, or that is not a number
- **THEN** the save is rejected with an error on the tax rate field

#### Scenario: Unsupported language or reminder schedule
- **WHEN** a user submits a language or reminder schedule outside the supported lists
- **THEN** the save is rejected with an error on that field

### Requirement: New invoices start with the customer's defaults
When a customer is picked on a new invoice, the invoice SHALL start with that customer's tax rate, language and reminder schedule.

#### Scenario: Pick a customer with defaults
- **WHEN** a user picks a customer that has defaults on a new invoice
- **THEN** the invoice's tax rate, language and reminder schedule show the customer's values

#### Scenario: Pick a customer without defaults
- **WHEN** a user picks a customer that has no defaults
- **THEN** the invoice's tax rate, language and reminder schedule are blank

### Requirement: Defaults can be overridden on a single invoice
Each default SHALL be editable on an invoice and the change SHALL NOT alter the customer.

#### Scenario: Override a default
- **WHEN** a user changes the tax rate, language or reminder schedule on an invoice and saves
- **THEN** the invoice stores the changed value and the customer's default is unchanged

### Requirement: Changing a default does not alter existing invoices
Each invoice SHALL store its own copy of the values, so later customer edits SHALL NOT change existing invoices.

#### Scenario: Edit a customer default after invoicing
- **WHEN** a user changes a customer's default tax rate after invoices were created for it
- **THEN** those invoices keep the tax rate they were saved with
