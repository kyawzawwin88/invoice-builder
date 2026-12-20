## ADDED Requirements

### Requirement: Unit tests load shared glass styles
Every package whose tests import UI that uses `@liqui-design/glass` SHALL run under vitest without a CSS extension error, and SHALL produce a coverage summary that meets the 100% thresholds.

#### Scenario: Customer records and statement tests run
- **WHEN** the unit tests of `nextjs-customer-records` and `nextjs-statement` run
- **THEN** they pass and report 100% coverage

### Requirement: Entry pages have no content outside landmarks
Every page rendered by the app shell SHALL have all visible content, including the brand, inside a landmark, so the axe `region` rule passes without being disabled.

#### Scenario: Accessible login page
- **WHEN** the login page of any app is scanned with axe
- **THEN** no `region` violation is reported

### Requirement: Coverage is deterministic
The 100% coverage thresholds SHALL be met on every run, without depending on request timing.

#### Scenario: Import retried after losing the slots
- **WHEN** another request takes the plan slots between classifying and reserving an import
- **THEN** the import is classified again against the remaining capacity, and a test covers this without a real race
