## ADDED Requirements

### Requirement: Only drafts can be edited or deleted
The server SHALL edit or delete an invoice only while its status is draft and it has no issued snapshot, in all six apps. The condition SHALL be part of the write itself. A refused request SHALL leave the stored invoice unchanged and SHALL tell the user that it is no longer a draft, whatever the submitted fields are.

#### Scenario: Edit or delete a draft
- **WHEN** the owner saves or deletes their draft
- **THEN** the change is stored, or the draft is removed

#### Scenario: Not a draft
- **WHEN** the owner submits an edit or a delete for an issued, due-soon, overdue or paid invoice, also by calling the action directly
- **THEN** it is refused and the stored invoice is unchanged

#### Scenario: Issued after the page was opened
- **WHEN** the invoice is issued between opening the page and submitting an edit or a delete
- **THEN** nothing is changed or removed and the user is told it is no longer a draft

#### Scenario: Invalid fields on an issued invoice
- **WHEN** an edit with invalid fields is submitted for an invoice that is not a draft
- **THEN** the user is told it is no longer a draft and no field errors are shown

#### Scenario: No access
- **WHEN** the request has no session, or the id is unknown, malformed or another owner's
- **THEN** nothing is read, changed or removed, and the user is sent to sign in or gets a not-found response

### Requirement: Edit and delete controls
The invoice detail page SHALL offer **Edit invoice** and **Delete invoice** on drafts only. Delete SHALL ask for confirmation, remove the draft permanently and return to `/invoices`. This supersedes the unconditional edit link of the invoice detail actions.

#### Scenario: Delete a draft
- **WHEN** the owner chooses Delete invoice and confirms
- **THEN** the draft is removed and the invoice list is shown

#### Scenario: Cancel
- **WHEN** the owner cancels the confirmation
- **THEN** nothing is deleted

#### Scenario: Not a draft
- **WHEN** the owner opens the detail page of an invoice that is not a draft
- **THEN** neither Edit invoice nor Delete invoice is offered

### Requirement: Edit page of an invoice that is not a draft
Opening `/invoices/{id}/edit` for an invoice that is not a draft SHALL redirect to `/invoices/{id}`.

#### Scenario: Open the edit page of an issued invoice
- **WHEN** the owner opens the edit page of an issued invoice
- **THEN** they arrive at its detail page

### Requirement: Deleted drafts
A number held by a deleted draft SHALL NOT be assigned again. Deleting a draft generated from a recurring series SHALL leave no record of it; a run that still has to finish that period creates the period's draft again.

#### Scenario: Deleted numbered draft
- **WHEN** a draft that holds a number is deleted and another draft is issued
- **THEN** the new invoice gets a later number

#### Scenario: Deleted generated draft of an unfinished period
- **WHEN** a generated draft is deleted while its series still points at that period
- **THEN** the next run creates one draft for the period again
