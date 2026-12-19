## ADDED Requirements

### Requirement: Server-side validation with field-level errors
The customer service SHALL validate required fields and the billing email format on the server for create, edit, and inline add. Each error SHALL be shown beside its field and associated with the input through `aria-invalid="true"` and `aria-describedby`. Validation errors SHALL block the save and keep the entered values.

#### Scenario: Missing required field
- **WHEN** a user submits a customer without a name
- **THEN** nothing is saved, "Name is required" appears beside the Name field, and the Name input has `aria-invalid="true"` and `aria-describedby` pointing at that message

#### Scenario: Invalid email on a crafted request
- **WHEN** a request bypasses the form and sends a malformed billing email
- **THEN** the server refuses it with a billing email error and saves nothing

### Requirement: Duplicate customer warning
When the trimmed name or billing email of a customer being created or edited matches, ignoring case, another customer of the same owner in the same app, the system SHALL hold the save and show a warning beside the matching field. Archived customers SHALL be included and the warning SHALL say the match is archived. The customer being edited SHALL NOT match itself. The user SHALL be able to save anyway.

#### Scenario: Matching name
- **WHEN** a user creates "ACME" while an active customer "Acme" exists
- **THEN** nothing is saved and a warning appears beside Name, linked with `aria-describedby`, with a "Save anyway" button

#### Scenario: Save anyway
- **WHEN** the user chooses "Save anyway" after a warning
- **THEN** the customer is saved

#### Scenario: Matching archived customer
- **WHEN** a billing email matches only an archived customer
- **THEN** the warning says the match is archived

#### Scenario: Edit without change
- **WHEN** a user saves an existing customer without matching any other customer
- **THEN** no warning appears

#### Scenario: Other owner or app
- **WHEN** the only match belongs to another owner or another app
- **THEN** no warning appears
