## ADDED Requirements

### Requirement: Drag and drop CSV upload
The customer import upload step SHALL offer a drop zone that takes one CSV file by drag and drop, or by click, Enter, or Space, and SHALL show the name of the chosen file. The drop zone SHALL have the accessible name "CSV file" and SHALL be described by the import help text. The chosen file SHALL be submitted as the `file` field of the existing upload step.

#### Scenario: Drop a CSV
- **WHEN** a user drops a `.csv` file of at most 500 KB on the drop zone and presses Upload
- **THEN** the file name is shown
- **AND** the file is submitted and the column mapping step opens

#### Scenario: Pick with the keyboard
- **WHEN** a user focuses the drop zone and presses Enter or Space
- **THEN** the browser file picker opens for CSV files

### Requirement: Reject unsuitable files before upload
The drop zone SHALL reject a file that is not a CSV, a file over 500 KB, and a drop of more than one file. It SHALL show the reason in an element with `role="alert"` and SHALL NOT submit the rejected file or the upload form. The server SHALL keep validating the file.

#### Scenario: Wrong file type
- **WHEN** a user drops a `.txt` file
- **THEN** an alert says to choose a CSV file
- **AND** pressing Upload does not submit the form

#### Scenario: File too large
- **WHEN** a user drops a CSV over 500 KB
- **THEN** an alert states the 500 KB limit and the form is not submitted

#### Scenario: More than one file
- **WHEN** a user drops two files
- **THEN** an alert says to choose one CSV file and the form is not submitted
