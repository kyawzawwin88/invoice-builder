## ADDED Requirements

### Requirement: Payment reminder day
The system SHALL determine at most one reminder day from an invoice's saved reminder preset and due date: the due day for `on-due`, or the 3rd, 7th or 14th UTC calendar day after it for `after-3`, `after-7` or `after-14`. The day SHALL be returned as 00:00:00.000Z. Every preset SHALL have a defined timing, enforced by the type check.

#### Scenario: On the due date
- **WHEN** the preset is `on-due`
- **THEN** the reminder day is the due day

#### Scenario: After the due date
- **WHEN** the preset is `after-3`, `after-7` or `after-14`
- **THEN** the reminder day is 3, 7 or 14 UTC calendar days after the due day

#### Scenario: Calendar boundaries
- **WHEN** the days after the due date cross a month, year or leap day
- **THEN** the reminder day is that many UTC calendar days after the due day

#### Scenario: Time of day of the due date
- **WHEN** two due dates are at 00:00:00.000Z and 23:59:59.999Z of one UTC day
- **THEN** both give the same reminder day

#### Scenario: No reminder
- **WHEN** the preset is `none` or unset, or there is no due date
- **THEN** there is no reminder

### Requirement: Reminder day is not proof of issue
The reminder day SHALL be derived from the invoice's current values and SHALL NOT be stored. It SHALL NOT be taken to mean that the invoice is issued or unpaid, because a numbered draft also has a due date; whatever sends reminders MUST check that itself.

#### Scenario: Numbered draft
- **WHEN** a numbered draft that is not issued has a due date and a preset
- **THEN** a reminder day is determined, and the sender must still refuse to send for it

#### Scenario: Due date changes
- **WHEN** the preset or due date of an invoice changes
- **THEN** the next determination uses the new values
