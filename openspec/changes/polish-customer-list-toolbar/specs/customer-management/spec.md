## ADDED Requirements

### Requirement: Customer list search has no visible label
The customer list search box SHALL NOT show a visible "Search customers" label. It SHALL keep the accessible name "Search customers" and its placeholder.

#### Scenario: Search box name
- **WHEN** the customer list renders
- **THEN** no visible "Search customers" text appears and the search box is still found by the name "Search customers"

### Requirement: Export button shows progress
While a CSV export is starting or its job is running, the Export customers to CSV button SHALL be disabled and show a loading indicator inside the button. The button SHALL set `aria-busy`, hide the indicator from assistive technology, and keep its accessible name. It SHALL be enabled again when the export finishes, fails, or cannot be found or started.

#### Scenario: Export in progress
- **WHEN** a user selects Export customers to CSV
- **THEN** the button is disabled with an in-button indicator until the job finishes or fails

#### Scenario: Export ends
- **WHEN** the job finishes, fails, is not found, or cannot be started
- **THEN** the button is enabled and the indicator is gone

### Requirement: Export outcome is shown in a Toast
When the export finishes the customer list SHALL show a success Toast "Your export was downloaded.". When the export fails, cannot be found, or cannot be started it SHALL show an error Toast with the failure message. The list SHALL NOT show these outcomes as inline status or alert text.

#### Scenario: Export finishes
- **WHEN** the export file has been downloaded
- **THEN** a success Toast says "Your export was downloaded."

#### Scenario: Export fails
- **WHEN** the worker reports a failure, the job is missing, or the export cannot be started
- **THEN** an error Toast shows the failure message and nothing is downloaded
