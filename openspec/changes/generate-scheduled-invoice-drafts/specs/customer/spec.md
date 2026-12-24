## ADDED Requirements

### Requirement: Generate a draft for each due series period
The scheduled run SHALL create one invoice draft from the saved defaults of every active series template that is due, in the series owner's own data.

#### Scenario: Due series
- **WHEN** the run handles a series template whose due date has arrived
- **THEN** a draft exists for its customer with the saved line items, currency, tax rate, terms and other defaults
- **AND** the draft total equals the series amount
- **AND** the draft has no invoice number and is not issued

#### Scenario: Not due, paused or removed
- **WHEN** a series is not yet due, is paused or is removed
- **THEN** the run creates no draft for it

#### Scenario: Schedule without defaults
- **WHEN** the run handles a due schedule saved without defaults
- **THEN** it creates no draft and charges and advances as before

### Requirement: One draft per series and period
The system SHALL store at most one generated invoice for each owner, series and billing period.

#### Scenario: Retry after a partial run
- **WHEN** a run stops after creating a draft and before advancing the series, and runs again
- **THEN** the same draft is reused and the series advances once

#### Scenario: Concurrent runs
- **WHEN** two runs handle the same series and period at the same time
- **THEN** one draft exists

#### Scenario: Edited draft
- **WHEN** the user edited the draft before the retry
- **THEN** the edits are kept

#### Scenario: Next period
- **WHEN** the series falls due in its next period
- **THEN** a new draft is created for that period

### Requirement: Drafts do not depend on autopay
A series template SHALL move to its next period once its draft exists and its charge is not pending.

#### Scenario: Autopay off
- **WHEN** the customer has autopay off
- **THEN** the draft is created, nothing is charged and the series moves to its next period

#### Scenario: Pending charge
- **WHEN** the payment provider cannot be reached
- **THEN** the series keeps its period and the next run reuses the draft

### Requirement: Isolate draft failures
A draft that cannot be created SHALL NOT stop other series or owners, SHALL NOT be charged or advanced, and SHALL be reported by the run.

#### Scenario: One series fails
- **WHEN** creating the draft of one series fails
- **THEN** the other due series are still handled
- **AND** the signed scheduled route answers 500 so the run is delivered again
