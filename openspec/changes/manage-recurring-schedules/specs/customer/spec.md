## ADDED Requirements

### Requirement: Pause and resume from the list
The Recurring Invoice tab SHALL offer Pause on each active schedule and Resume on each paused schedule, without opening its form. The change SHALL apply only to a schedule of the signed-in owner and the shown customer, and SHALL leave its other saved values unchanged.

#### Scenario: Pause
- **WHEN** the user chooses Pause on an active schedule
- **THEN** the list shows it as paused and later scheduled runs neither draft nor charge it

#### Scenario: Resume with a future due date
- **WHEN** the user resumes a paused schedule whose due date is today or later
- **THEN** it is active and keeps that due date

#### Scenario: Resume after missed periods
- **WHEN** the user resumes a paused schedule whose due date has passed
- **THEN** its next due date is the first one from today on, and the missed periods are neither drafted nor charged

#### Scenario: Repeated request
- **WHEN** the same pause or resume is sent twice
- **THEN** the second one changes nothing

#### Scenario: Schedule that is gone or not the owner's
- **WHEN** the schedule was removed, or belongs to another owner or customer
- **THEN** nothing changes and the user is told that it no longer exists

### Requirement: Show the next scheduled run
Each schedule in the list SHALL state its next scheduled run.

#### Scenario: Future run
- **WHEN** an active schedule is due after today (UTC)
- **THEN** its row shows that date as the next run

#### Scenario: Due now
- **WHEN** an active schedule is due today or earlier (UTC)
- **THEN** its row says that it is due now, and does not show a past date as the next run

#### Scenario: Paused
- **WHEN** a schedule is paused
- **THEN** its row says that no run is scheduled while it is paused

### Requirement: Edits keep the paused state
Saving a schedule's edit form SHALL NOT pause or resume it.

#### Scenario: Form opened before a pause
- **WHEN** the user opens the form, the schedule is paused elsewhere, and the user saves the form
- **THEN** the edited values are saved and the schedule stays paused
