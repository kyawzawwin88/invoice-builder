## ADDED Requirements

### Requirement: Seller details on a draft
The invoice editor SHALL offer a seller name and a seller billing address. Both SHALL be optional when saving a draft, trimmed, and limited to 200 and 1000 characters. They SHALL persist with the draft and show in the billing details of the detail page. Choosing a customer SHALL NOT change them.

#### Scenario: Incomplete draft
- **WHEN** a user saves a draft without seller details
- **THEN** the draft is saved

#### Scenario: Too long
- **WHEN** a seller name over 200 characters or a seller billing address over 1000 characters is submitted
- **THEN** nothing is saved and that field shows an error

#### Scenario: Reopen
- **WHEN** a draft with seller details is reopened
- **THEN** the editor and the detail page show them

### Requirement: Issuance check
The server SHALL check a stored draft, scoped to its owner, and report it ready only when it has a seller name, a seller billing address, a customer the owner has, a customer billing address and at least one valid line item. Whitespace-only values SHALL count as missing. It SHALL return every failure at once, keyed by field, and by row and field for line items. A draft with no line items SHALL get its own error. It SHALL change nothing.

#### Scenario: Ready draft
- **WHEN** a draft meets every requirement
- **THEN** the check succeeds

#### Scenario: Everything missing
- **WHEN** a draft lacks seller details, a billing address and line items
- **THEN** the result carries an error for each of them

#### Scenario: Another owner's or unknown invoice
- **WHEN** the id is unknown or belongs to another user
- **THEN** the result is not found

#### Scenario: Not a draft
- **WHEN** the invoice is not a draft
- **THEN** it is not reported ready and carries no field errors

#### Scenario: Draft saved before seller details existed
- **WHEN** such a draft is opened
- **THEN** it opens and saves without migration and reports the missing seller details

### Requirement: Issuance errors are visible before issuance
On a saved draft the edit page SHALL show each outstanding error beside its field, with the input marked `aria-invalid` and described by the message, and the detail page SHALL list them. Notices SHALL NOT block saving. A failed save's error SHALL take precedence on the same field. After a successful save the notices SHALL reflect the saved draft without a reload. The new-invoice form and non-draft invoices SHALL show none.

#### Scenario: Fix one of two errors
- **WHEN** a draft lacks seller name and seller billing address and the user saves only a seller name
- **THEN** the seller name notice disappears and the seller billing address notice remains

#### Scenario: No line items
- **WHEN** a saved draft has no line items
- **THEN** the line-items section shows an announced error
