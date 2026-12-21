## ADDED Requirements

### Requirement: Invoice list
Each of the six apps SHALL show a signed-in user their invoices at `/invoices`, one row per invoice, newest date first. Each row SHALL show the customer's name, the invoice number, the date, the total and the status, and SHALL link to the invoice's edit page. A request without a valid session SHALL be redirected to `/login`.

#### Scenario: List own invoices
- **WHEN** a signed-in user opens `/invoices`
- **THEN** the page lists that user's invoices in this app with customer name, invoice number, date, total and status, newest date first

#### Scenario: Customer no longer listed
- **WHEN** an invoice's customer cannot be found
- **THEN** the row still appears with the customer shown as "Unknown customer"

#### Scenario: Empty state
- **WHEN** a signed-in user has no invoices
- **THEN** the page says there are no invoices yet and links to `/invoices/new`

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/invoices`
- **THEN** it is redirected to `/login`

### Requirement: Invoice list values
The invoice number SHALL be shown when one is assigned and "—" otherwise. The date SHALL be the issue date when present and the creation date otherwise. The total SHALL be the stored server-computed total formatted in the invoice's currency, or the total computed from its stored rows when the invoice was saved before totals existed. The status SHALL use the existing invoice statuses and badges.

#### Scenario: Invoice without a number
- **WHEN** an invoice has no assigned number
- **THEN** its invoice number cell shows "—"

#### Scenario: Date and total
- **WHEN** an invoice has an issue date
- **THEN** the date shown is the issue date
- **AND** an invoice without one shows its creation date
- **AND** the total shown is the stored total in the invoice's currency

### Requirement: Invoice list scope
The invoice list SHALL read only invoices owned by the signed-in user from the current app's own database. An invoice owned by another user, or stored by another app, SHALL NOT appear, even when the owner id is the same.

#### Scenario: Another owner's invoices
- **WHEN** two users each have invoices in the same app
- **THEN** each user's list shows only their own invoices

#### Scenario: Another app's invoices
- **WHEN** the same user id has invoices in two different apps
- **THEN** each app's list shows only the invoices stored by that app
