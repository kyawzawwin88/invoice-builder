## ADDED Requirements

### Requirement: Breadcrumb trail for invoice routes
`/invoices` and an invoice's own route are pages, so the trail SHALL link **Invoice** and show an invoice id as "Details". This supersedes the earlier omission of `/invoices` and invoice ids.

#### Scenario: Invoice detail page
- **WHEN** a signed-in user opens `/invoices/i1`
- **THEN** the trail reads Dashboard, Invoice, Details, with Invoice linking to `/invoices` and Details as the current page

#### Scenario: Invoice edit page
- **WHEN** a signed-in user opens `/invoices/i1/edit`
- **THEN** the trail reads Dashboard, Invoice, Details, Edit, with Details linking to `/invoices/i1`
