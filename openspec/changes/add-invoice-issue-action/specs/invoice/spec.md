## ADDED Requirements

### Requirement: Issue action
The invoice detail page SHALL let the owner issue a ready draft after a confirmation, in all six apps, and SHALL then show the issued invoice with its number and due date.

#### Scenario: Issue a ready draft
- **WHEN** the owner chooses Issue invoice on a ready draft and confirms
- **THEN** the draft is issued once and its detail page shows the invoice number and due date

#### Scenario: Cancel
- **WHEN** the owner cancels the confirmation
- **THEN** nothing is issued

#### Scenario: Draft not ready
- **WHEN** a draft has outstanding issuance errors
- **THEN** the errors are listed and no issue action is offered

#### Scenario: Not a draft
- **WHEN** the invoice is not a draft
- **THEN** no issue action is offered

#### Scenario: Draft became incomplete
- **WHEN** the draft stops being ready after the page was opened and the owner confirms
- **THEN** nothing is issued and the page shows the reasons

#### Scenario: Already issued
- **WHEN** the invoice was issued after the page was opened and the owner confirms
- **THEN** the detail page shows the first issued number and due date, unchanged

#### Scenario: No access
- **WHEN** the request has no session, or the id is unknown or another owner's
- **THEN** nothing is issued, and the user is sent to sign in or gets a not-found page

### Requirement: Review from the edit page
The edit page of a draft SHALL link to the detail page to review the saved draft.

#### Scenario: Review a saved draft
- **WHEN** the owner follows the review link on a draft's edit page
- **THEN** the detail page shows the stored draft
