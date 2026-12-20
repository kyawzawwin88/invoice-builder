## ADDED Requirements

### Requirement: Placements on a recruitment customer
The recruitment app SHALL let a signed-in user add, view, edit and remove placements on a customer. A placement SHALL have a candidate name, role, start date, optional end date and rate.

#### Scenario: Add and view a placement
- **WHEN** the user saves a valid placement on a customer
- **THEN** it is listed on that customer's page and is still there after reload

#### Scenario: Invalid placement
- **WHEN** a required field is empty, a date is not a date, the rate is not an amount, or the end date is before the start date
- **THEN** nothing is saved and the form shows one error with the values kept

#### Scenario: Edit and remove
- **WHEN** the user edits or removes a placement
- **THEN** only that placement changes

### Requirement: Contracts and projects on a B2B services or subcontractors customer
The B2B services app and the subcontractors app SHALL each let a signed-in user add, view, edit and remove contracts (title, reference, start date, optional end date, value) and projects (name, optional contract, status) on a customer.

#### Scenario: Link a project to a contract
- **WHEN** the user saves a project with one of the customer's contracts
- **THEN** the project shows that contract

#### Scenario: Foreign contract
- **WHEN** the project names a contract that is not one of this customer's contracts
- **THEN** the project is not saved

#### Scenario: Remove a linked contract
- **WHEN** the user removes a contract that projects use
- **THEN** the contract is removed and those projects have no contract

### Requirement: Records belong to one app, user and customer
Records SHALL be stored in the owning app's database and every read and write SHALL be scoped to the signed-in user and the customer. An app SHALL NOT import another app's code.

#### Scenario: Other user or customer
- **WHEN** a user reads or changes a record of another user, or for a customer the user does not own
- **THEN** nothing is read or changed

### Requirement: Other apps unchanged
The freelancers, small-business and cross-border apps SHALL keep their current customer pages.

#### Scenario: No records section
- **WHEN** a user opens a customer in one of those apps
- **THEN** no placements, contracts or projects appear
