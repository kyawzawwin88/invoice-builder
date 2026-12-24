## ADDED Requirements

### Requirement: Invoice detail page
Each of the six apps SHALL show a signed-in user any of their invoices, read-only, at `/invoices/{id}`. The page SHALL show the billing details (customer name, billing address, currency, payment terms, tax rate and, when assigned, the invoice number), the created, issued, due and paid dates, the line items with their amounts, and the subtotal, tax and total. A request without a valid session SHALL be redirected to `/login`.

#### Scenario: Read own invoice
- **WHEN** a signed-in user opens `/invoices/{id}` for one of their invoices
- **THEN** the page shows its billing details, dates, line items and totals without editable fields

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/invoices/{id}`
- **THEN** it is redirected to `/login`

### Requirement: Invoice detail values
A missing date SHALL show "–". Totals SHALL be the stored server-computed totals in the invoice currency's precision, or those computed from the stored rows when the invoice was saved before totals existed. A customer that cannot be found SHALL read "Unknown customer". An archived customer SHALL still show their name. An invoice with no stored line items SHALL say it has none.

#### Scenario: Invoice saved before line items and totals
- **WHEN** a user opens an invoice with no line items and no stored totals
- **THEN** the page renders, says there are no line items and shows zero totals

#### Scenario: Zero-decimal currency
- **WHEN** the invoice currency is JPY
- **THEN** amounts are shown without forced decimal places

#### Scenario: Missing dates
- **WHEN** an invoice has no issue, due or paid date
- **THEN** each of those shows "–"

#### Scenario: Unknown customer
- **WHEN** the invoice's customer cannot be found
- **THEN** the customer reads "Unknown customer" and no send-by-email control is offered

### Requirement: Invoice detail scope
The page SHALL read only an invoice owned by the signed-in user from the current app's own database. An unknown id, a malformed id and another owner's id SHALL all give the standard not-found response.

#### Scenario: Another owner's invoice
- **WHEN** a user opens the id of another user's invoice
- **THEN** the response is not found

#### Scenario: Malformed id
- **WHEN** a user opens `/invoices/not-an-id`
- **THEN** the response is not found

### Requirement: Invoice detail actions
The page SHALL offer only actions that exist: a link to edit the invoice, and the existing confirmed send-by-email control when the customer is found. It SHALL NOT show disabled or placeholder actions.

#### Scenario: Edit
- **WHEN** a user follows **Edit** on the detail page
- **THEN** they arrive at `/invoices/{id}/edit`

### Requirement: Invoice rows open the detail page
Invoice list rows and a customer's invoice history rows SHALL link to the invoice's detail page. This supersedes the edit-page row link of the invoice list. The redirect after creating a draft SHALL stay on the edit page.

#### Scenario: Open an invoice from a row
- **WHEN** a user follows a row in the invoice list or in a customer's invoice history
- **THEN** they arrive at `/invoices/{id}`
