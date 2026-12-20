## ADDED Requirements

### Requirement: Plan sets the active customer limit
Each workspace SHALL have a plan, and each plan SHALL have a configurable limit on active customers. A plan with no limit SHALL be unlimited. A workspace with no stored plan, or an unknown plan, SHALL use the default plan.

#### Scenario: Default plan
- **WHEN** a workspace has no stored plan
- **THEN** the default plan's limit applies

#### Scenario: Limits differ per plan
- **WHEN** two workspaces are on plans with different configured limits
- **THEN** each workspace is limited by its own plan's limit

#### Scenario: Unlimited plan
- **WHEN** a workspace is on a plan with no limit
- **THEN** creating and unarchiving customers is never blocked by the limit

### Requirement: Only active customers count
The system SHALL count only non-archived customers toward the limit.

#### Scenario: Archived customers are excluded
- **WHEN** a workspace has archived customers and its active count is below the limit
- **THEN** creating a customer succeeds

### Requirement: Creating past the limit is blocked
The server SHALL refuse to create a customer, by form, inline add or CSV import, when the workspace already has as many active customers as its plan allows, and SHALL store nothing.

#### Scenario: Create at the limit
- **WHEN** the workspace's active count equals its limit and the owner submits a valid new customer
- **THEN** the server returns a limit-reached result, no customer is stored, and the form shows an alert saying the active customer limit for the plan was reached and that upgrading the plan raises it

#### Scenario: Create below the limit
- **WHEN** the active count is below the limit
- **THEN** the customer is created

#### Scenario: Import past the limit
- **WHEN** a CSV import has more valid rows than the remaining capacity
- **THEN** rows up to the capacity are imported and the rest are reported as over the limit and not stored

### Requirement: Unarchiving past the limit is blocked
The server SHALL refuse to unarchive a customer when the workspace already has as many active customers as its plan allows, and the customer SHALL stay archived.

#### Scenario: Unarchive at the limit
- **WHEN** the active count equals the limit and the owner unarchives an archived customer
- **THEN** the customer stays archived and the customer page shows the upgrade prompt as an alert

#### Scenario: Unarchive below the limit
- **WHEN** the active count is below the limit
- **THEN** the customer becomes active

### Requirement: Existing customers stay accessible
A workspace over its limit SHALL still be able to list, view, edit and archive its customers.

#### Scenario: Over the limit
- **WHEN** a workspace has more active customers than its limit, for example after a plan change
- **THEN** listing, viewing, editing and archiving customers still work
