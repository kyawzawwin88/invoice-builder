## ADDED Requirements

### Requirement: Required customer fields are marked before submit
The customer form SHALL mark every field that the server requires, before the user submits it. The mark SHALL be visible text in the reader's language that does not rely on color alone, and the input SHALL have `aria-required="true"`. The form SHALL take its required fields from the same list that the server validation uses. Fields that the server does not require SHALL NOT be marked.

#### Scenario: New customer form
- **WHEN** a user opens the form to create a customer
- **THEN** Name, Billing email, Address line 1, and Country are marked as required before any submit, and no other field is marked

#### Scenario: Edit and inline add
- **WHEN** a user edits a customer or adds one in place from another screen
- **THEN** the same fields are marked as required

#### Scenario: Missing required field after submit
- **WHEN** a user submits the form without Address line 1 and Country
- **THEN** nothing is saved, the entered values stay, the existing error appears beside each missing field, and the fields stay marked
