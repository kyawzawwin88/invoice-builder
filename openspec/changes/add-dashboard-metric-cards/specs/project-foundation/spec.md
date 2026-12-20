## ADDED Requirements

### Requirement: Dashboard metric cards
`/dashboard` in each of the six apps SHALL show a Customers card and an Invoices card. Each card SHALL be one link whose accessible name contains its label and count. A count of zero SHALL render as `0`.

#### Scenario: Counts for the signed-in user
- **WHEN** a signed-in user with 3 active customers and 7 invoices opens `/dashboard`
- **THEN** the Customers card reads "Customers 3" and links to `/customers`
- **AND** the Invoices card reads "Invoices 7" and links to `/invoices/new`

#### Scenario: No data yet
- **WHEN** a signed-in user with no customers and no invoices opens `/dashboard`
- **THEN** both cards show `0`

### Requirement: Dashboard counts are per user
The Customers card SHALL count the signed-in user's active customers. The Invoices card SHALL count the signed-in user's invoices of any status. No other user's records SHALL be counted. The Invoices card SHALL link to `/invoices/new` because no invoice list route exists.

#### Scenario: Another user's data is not counted
- **WHEN** other users have customers and invoices
- **THEN** only the signed-in user's records are counted

### Requirement: Dashboard quick actions
`/dashboard` SHALL keep links to New customer and New invoice.

#### Scenario: Quick actions
- **WHEN** `/dashboard` is shown
- **THEN** links New customer (`/customers/new`) and New invoice (`/invoices/new`) are present
