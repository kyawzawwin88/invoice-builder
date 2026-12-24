## ADDED Requirements

### Requirement: Convert selected records into draft line items
In an app that configures a line conversion, the selection card SHALL offer a keyboard-accessible button that adds one draft line per selected record. In the Recruitment app a line holds the timesheet's hours, its placement's rate, and the candidate, role and period. Typed lines SHALL be kept and blank rows SHALL be removed. Converted lines SHALL be ordinary draft lines: editable, validated by the row rules, counted in the totals and persisted with the draft.

#### Scenario: Convert with typed lines
- **WHEN** a user with a typed line and a blank row converts two selected timesheets
- **THEN** the typed line is kept, the blank row is gone and two lines are added

#### Scenario: Ticking only
- **WHEN** a user ticks a record and does not use the button
- **THEN** no line is added

#### Scenario: Nothing selected
- **WHEN** the button is used with no record selected
- **THEN** no line is added and the status says to select one

#### Scenario: App without a conversion
- **WHEN** an app configures no line conversion
- **THEN** there is no button and draft editing behaves as before

### Requirement: Only usable server-built lines are offered
The server SHALL build lines only from the signed-in owner's approved records of the listed customer. A missing placement, a placement of another customer or owner, a rate that is not greater than 0 with at most 2 decimals, or hours the row rules reject SHALL give a message and no line. The other selected records SHALL still convert.

#### Scenario: Unusable record among usable ones
- **WHEN** one selected timesheet has no usable rate
- **THEN** the others are converted and the status names that timesheet and the reason

#### Scenario: Pending or foreign records
- **WHEN** a timesheet is pending or belongs to another customer or owner
- **THEN** no line can be made from it

### Requirement: Converting again adds no duplicate
A converted line SHALL remember its source record through edits, saving and reopening. Converting SHALL skip a record that is already on the draft and say how many were skipped.

#### Scenario: Repeat after reopen
- **WHEN** a draft with converted lines is saved, reopened and converted again
- **THEN** no line is added

#### Scenario: Deleted line
- **WHEN** a converted line is deleted and its record converted again
- **THEN** the line is added again

#### Scenario: Marker stays private
- **WHEN** the invoice is shown or issued
- **THEN** the source id is not part of the detail data or the snapshot

### Requirement: Converted lines leave with their customer
When the invoice customer is changed or cleared, the editor SHALL remove converted lines, keep typed lines and announce how many were removed.

#### Scenario: Customer changes
- **WHEN** a draft with converted and typed lines gets another customer
- **THEN** only the typed lines remain and the removal is announced
