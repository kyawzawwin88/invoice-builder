## ADDED Requirements

### Requirement: Settlement details are captured on a cross-border draft
In the Cross-border app, the invoice editor SHALL let the user enter a settlement currency, an exchange rate and a rate date next to the invoice currency. The server SHALL store them on the owner's draft, and the edit page and the invoice page SHALL show the stored values.

#### Scenario: Save and reopen
- **WHEN** the user saves a draft with invoice currency USD, settlement currency SGD, rate 1.34567891 and a rate date of today
- **THEN** the draft stores exactly those values, and both the edit page and the invoice page show them

#### Scenario: No settlement currency
- **WHEN** the user saves a draft with the settlement currency, rate and rate date all empty
- **THEN** the draft is saved without settlement details, and the invoice page shows no settlement rows

#### Scenario: Settlement removed
- **WHEN** the user clears all three values on a draft that has them and saves
- **THEN** the stored settlement details are removed

### Requirement: Settlement details are validated on the server
The server SHALL refuse the whole save, keep the submitted values and show an error on each wrong field when the settlement details are incomplete or invalid. The rate SHALL be greater than 0 with at most 10 digits before and 8 after the decimal point. The rate date SHALL be a real calendar date that is not in the future.

#### Scenario: Incomplete details
- **WHEN** a settlement currency is chosen without a rate or without a rate date, or a rate or rate date is entered without a settlement currency
- **THEN** nothing is saved and each missing field has an error

#### Scenario: Same currency
- **WHEN** the settlement currency equals the invoice currency
- **THEN** nothing is saved and the settlement currency has an error

#### Scenario: Invalid rate
- **WHEN** the rate is 0, negative, not a plain decimal number, or has more digits than allowed
- **THEN** nothing is saved and the rate has an error

#### Scenario: Invalid date
- **WHEN** the rate date is not a real calendar date or is in the future
- **THEN** nothing is saved and the rate date has an error

#### Scenario: Currency not listed
- **WHEN** the submitted settlement currency is not in the supported currency list
- **THEN** nothing is saved and the settlement currency has an error

### Requirement: Other apps are unchanged
An app that does not turn settlement details on SHALL show no settlement fields and SHALL ignore submitted settlement values.

#### Scenario: Freelancers draft
- **WHEN** a Freelancers user opens the invoice editor, or a request to that app submits settlement values
- **THEN** no settlement fields are shown, and the draft is stored without settlement details
