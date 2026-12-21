## ADDED Requirements

### Requirement: Invoice list navigation
The side navigation Invoice item and the dashboard Invoices card SHALL link to `/invoices`. The dashboard New invoice action SHALL keep linking to `/invoices/new`.

#### Scenario: Open the list from navigation
- **WHEN** a signed-in user follows the Invoice navigation item or the Invoices dashboard card
- **THEN** they arrive at `/invoices`
