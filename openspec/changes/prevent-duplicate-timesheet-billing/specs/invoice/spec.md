## ADDED Requirements

### Requirement: Issued lines keep their source
Issuing SHALL store, with each issued line, the source record the line came from. The source id SHALL stay server-side and SHALL NOT appear in the invoice detail data, PDF, email, client portal or other customer-facing output.

#### Scenario: Issue converted lines
- **WHEN** a draft with converted lines is issued
- **THEN** each issued line stores its source id

#### Scenario: Link stays private
- **WHEN** the issued invoice is shown, rendered as PDF or sent
- **THEN** no source id is included

### Requirement: A source is billed once
An owner's invoice SHALL NOT be issued when a line's source is billed on another of that owner's invoices, or when two of its lines have the same source. The refusal SHALL name the affected lines and say what to do, and the draft SHALL be unchanged. Another owner's invoices SHALL neither block nor be revealed. Typed lines are not checked.

#### Scenario: Second invoice
- **WHEN** a draft holds a timesheet that an issued invoice already billed
- **THEN** it is not issued, no number is taken and the line is named with that invoice's number

#### Scenario: Concurrent issue
- **WHEN** two drafts with the same timesheet are issued at the same moment
- **THEN** exactly one is issued

#### Scenario: Retry of the winner
- **WHEN** the successful issue request is repeated
- **THEN** it returns the invoice first issued

#### Scenario: Repeated source
- **WHEN** a draft has two lines from one source
- **THEN** it is not issued

#### Scenario: Issued before this change
- **WHEN** an invoice issued without a claim has a line from a source
- **THEN** that source counts as billed

#### Scenario: Another owner
- **WHEN** another owner billed the same source id
- **THEN** issuing is not affected

#### Scenario: Status change cannot skip the rule
- **WHEN** a status change would take a never-issued draft with sourced lines out of draft
- **THEN** nothing is written

### Requirement: Billed records are not offered
The selection SHALL leave out records that are billed. A saved draft that selected one SHALL still open and explain the problem.

#### Scenario: New draft
- **WHEN** a timesheet is billed
- **THEN** it cannot be selected or converted

#### Scenario: Saved draft
- **WHEN** a saved draft that selected a now billed timesheet is opened
- **THEN** the selection warns that it is left out and its line says it is already billed

### Requirement: Voiding releases sources
Voiding an invoice SHALL release its sources in the same write as the status change and SHALL keep its line-to-source link. Payment, reversal and overdue changes SHALL release nothing.

#### Scenario: Bill again after void
- **WHEN** an invoice is voided
- **THEN** its timesheets can be selected and issued again
