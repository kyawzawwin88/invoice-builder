## ADDED Requirements

### Requirement: Add a customer from the customer field
The invoice form SHALL offer **Add new customer** directly under the customer field, without losing entered values.

#### Scenario: New customer added
- **WHEN** the user adds a customer from the invoice form
- **THEN** the drawer closes and the new customer is selected

### Requirement: Invoice breadcrumb
Invoice pages SHALL show Invoice between Dashboard and the current page.

#### Scenario: New invoice
- **WHEN** the user opens the new invoice page
- **THEN** the breadcrumb reads Dashboard / Invoice / New
- **AND** no crumb links to a page that does not exist
