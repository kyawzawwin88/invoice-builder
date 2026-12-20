## ADDED Requirements

### Requirement: Validate tax IDs of EU and Australian customers
When a customer is saved, the system SHALL check its tax ID by the customer's country. An Australian ABN SHALL be checked locally with the official checksum (11 digits, weighted modulus 89). An EU VAT number SHALL be checked against VIES through its REST endpoint, from server code only, with a timeout. A tax ID of any other country, or an empty tax ID, SHALL be left `not_checked`. The check SHALL run on create, and on update when the tax ID or country changed or the last check was `unverified`.

#### Scenario: Valid ABN
- **WHEN** a customer in Australia is saved with a tax ID that passes the ABN checksum
- **THEN** the customer's tax ID status is `valid`

#### Scenario: Invalid ABN
- **WHEN** a customer in Australia is saved with a tax ID that fails the ABN checksum
- **THEN** the customer is saved with status `invalid`

#### Scenario: EU VAT number checked against VIES
- **WHEN** a customer in an EU member state is saved with a VAT number
- **THEN** the number is sent to VIES with the member state's country code
- **AND** the status is `valid` or `invalid` as VIES answers

#### Scenario: Other country
- **WHEN** a customer outside the EU and Australia is saved with a tax ID
- **THEN** no check runs and the status is `not_checked`

### Requirement: Saving does not depend on the validation service
The system SHALL save a customer when the validation service is unavailable, times out, or returns an error or an unreadable answer. The tax ID status SHALL then be `unverified`. An `invalid` result SHALL NOT block saving.

#### Scenario: VIES unavailable
- **WHEN** VIES does not answer in time or reports the member state unavailable
- **THEN** the customer is saved
- **AND** its tax ID status is `unverified`

#### Scenario: Retry after unverified
- **WHEN** a customer with status `unverified` is saved again
- **THEN** the tax ID is checked again

### Requirement: Show the tax ID validation status
The customer detail page SHALL show the tax ID status and when it was last checked. The edit page SHALL show the same beside the tax ID field. A customer saved before this change SHALL show `not_checked`.

#### Scenario: Status shown
- **WHEN** a user opens a customer whose tax ID was checked
- **THEN** the page shows the status and the time of the last check
