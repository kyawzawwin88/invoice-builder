## ADDED Requirements

### Requirement: Billing items on a subcontractors customer
The subcontractors app SHALL let a signed-in user add, view, edit and remove billing items on a customer. A billing item SHALL have a name, one of that customer's contracts, a contract amount and a cumulative progress percentage from 0 to 100.

#### Scenario: Add and view a billing item
- **WHEN** the user saves a valid billing item on a customer
- **THEN** it is listed on that customer's page with its contract title, contract amount and progress percentage, and is still there after reload

#### Scenario: Update progress
- **WHEN** the user changes the progress of a billing item
- **THEN** the new cumulative percentage replaces the old one, and no other billing item changes

#### Scenario: Progress limits
- **WHEN** the user saves a progress of 0, 100, or a value between them with at most 2 decimals
- **THEN** the billing item is saved

#### Scenario: Invalid billing item
- **WHEN** the name, contract, contract amount or progress is empty, the contract amount is not an amount with at most 2 decimals, or the progress is negative, above 100, not a number, or has more than 2 decimals
- **THEN** nothing is saved and the form shows one error with the values kept

#### Scenario: Foreign contract
- **WHEN** the billing item names a contract that is not one of this customer's contracts
- **THEN** the billing item is not saved

#### Scenario: Remove a billing item
- **WHEN** the user removes a billing item
- **THEN** only that billing item is removed

#### Scenario: Remove a contract with billing items
- **WHEN** the user removes a contract that billing items use
- **THEN** the billing items remain without a contract, and the next save of one requires a contract

#### Scenario: Other user or customer
- **WHEN** a user reads or changes a billing item of another user, or for a customer the user does not own
- **THEN** nothing is read or changed

#### Scenario: Other apps
- **WHEN** a user opens a customer in any other app
- **THEN** no billing items section appears
