## ADDED Requirements

### Requirement: Save a recurring series template
The freelancers app SHALL let the signed-in user save, for one of their customers, a series holding invoice defaults and a schedule, and edit it later under the same id.

#### Scenario: Save and reload
- **WHEN** the user saves valid defaults and a schedule and reloads the page
- **THEN** the series shows every saved value

#### Scenario: Edit
- **WHEN** the user changes the defaults or schedule of a saved series and saves
- **THEN** the same series holds the new values

#### Scenario: Another owner
- **WHEN** a request names a customer or series of another owner
- **THEN** nothing is read or changed

### Requirement: Reject an invalid template
The server SHALL validate defaults with the invoice rules, require at least one line item and a real due date, and save nothing when any value is invalid.

#### Scenario: Several errors
- **WHEN** the user saves a series with invalid defaults and an invalid schedule
- **THEN** every error appears beside its field
- **AND** the typed values stay

### Requirement: The template amount is the invoice total
The stored amount SHALL equal the invoice total of the line items, currency and tax rate, in the currency's minor units. A posted amount SHALL be ignored.

#### Scenario: Zero-decimal currency
- **WHEN** the currency is JPY and the total is 1100 yen
- **THEN** the stored amount is 1100 and autopay charges it once per period

#### Scenario: Unusable total
- **WHEN** the total is zero or not a safe integer
- **THEN** the series is refused with an error on the line items

### Requirement: Prefill from the customer
A new series SHALL start with the customer's saved defaults and SHALL NOT change the customer.

#### Scenario: New series
- **WHEN** the user opens a new series for a customer with saved defaults
- **THEN** the form shows them

### Requirement: Schedules without defaults are unchanged
A schedule saved without defaults SHALL list, charge, pause, resume and be removed as before, and editing it SHALL NOT add defaults or recompute its amount.

#### Scenario: Edit a plain schedule
- **WHEN** the user edits a schedule saved without defaults
- **THEN** it keeps the typed amount and gets no defaults

#### Scenario: Edit of the other kind
- **WHEN** an edit without defaults names a template, or an edit with defaults names a schedule saved without them
- **THEN** the edit is refused and the stored record is unchanged
