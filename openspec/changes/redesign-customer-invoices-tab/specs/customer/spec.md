## ADDED Requirements

### Requirement: Customer invoices tab
The Invoices tab SHALL show Outstanding, Overdue, Open invoices and Last statement once each, above the customer's invoices, newest first.

#### Scenario: Overdue invoice
- **WHEN** an invoice is overdue and its due date is known
- **THEN** its row says how many days it is overdue
- **AND** the Overdue figure is highlighted and shows how many invoices are overdue

#### Scenario: New invoice for this customer
- **WHEN** the user chooses New invoice on an active customer
- **THEN** the form opens with that customer and their defaults filled in
- **AND** a customer the user does not own is ignored

#### Scenario: Newer statement not sent yet
- **WHEN** a newer statement was generated after one was emailed
- **THEN** Last statement still shows the date of the last email
