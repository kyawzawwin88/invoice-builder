## ADDED Requirements

### Requirement: Milestones on a B2B services customer
The B2B services app SHALL let a signed-in user add, view, edit and remove milestones on a customer. A milestone SHALL have a name, one of that customer's projects, a billable amount and a status of Pending or Approved. A new milestone SHALL default to Pending.

#### Scenario: Add and view a milestone
- **WHEN** the user saves a valid milestone on a customer
- **THEN** it is listed on that customer's page with its project name, billable amount and status, and is still there after reload

#### Scenario: Invalid milestone
- **WHEN** the name, project or billable amount is empty, the billable amount is not an amount with at most 2 decimals, or the status is not in the list
- **THEN** nothing is saved and the form shows one error with the values kept

#### Scenario: Foreign project
- **WHEN** the milestone names a project that is not one of this customer's projects
- **THEN** the milestone is not saved

#### Scenario: Edit and remove
- **WHEN** the user edits or removes a milestone
- **THEN** only that milestone changes

#### Scenario: Remove a project with milestones
- **WHEN** the user removes a project that milestones use
- **THEN** the milestones remain without a project, and the next save of one requires a project

#### Scenario: Other user or customer
- **WHEN** a user reads or changes a milestone of another user, or for a customer the user does not own
- **THEN** nothing is read or changed

#### Scenario: Other apps
- **WHEN** a user opens a customer in any other app
- **THEN** no milestones section appears
