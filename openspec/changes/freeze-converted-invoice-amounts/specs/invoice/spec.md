## ADDED Requirements

### Requirement: Converted amounts are shown
An invoice with settlement details SHALL show its subtotal, tax and total in the settlement currency beside the originals. The rate is units of settlement currency per unit of invoice currency. The subtotal and total SHALL each be converted exactly and rounded once, half away from zero, to the settlement currency's decimals. The tax SHALL be the converted total minus the converted subtotal.

#### Scenario: Cross-border draft
- **WHEN** a draft has invoice currency USD, a settlement currency, a rate and a rate date
- **THEN** its page shows amounts converted from its current totals, the settlement currency, the rate and the rate date

#### Scenario: Different decimals
- **WHEN** one of the two currencies is JPY
- **THEN** the amounts are converted with that currency's zero decimals

#### Scenario: Very large amounts
- **WHEN** a converted amount is larger than a number can hold exactly
- **THEN** it is stored and shown exactly

### Requirement: Issuing freezes the settlement
Issuing SHALL store the settlement currency, rate, rate date and converted amounts in the snapshot, in the same conditional write as the rest of it. An issued invoice SHALL show the stored values.

#### Scenario: Repeated or concurrent issue
- **WHEN** a draft with settlement details is issued more than once
- **THEN** every call returns the same settlement values

#### Scenario: Edited while being issued
- **WHEN** the settlement changes between the check and the write
- **THEN** the draft is checked again and the changed values are frozen

#### Scenario: Live fields written later
- **WHEN** the live settlement fields of the issued invoice change
- **THEN** its page is unchanged

### Requirement: Invoices without frozen amounts
An invoice without settlement details SHALL have no settlement in its snapshot or on its page. An invoice issued before amounts were frozen SHALL show its stored settlement currency, rate and rate date without converted amounts, and nothing SHALL be written.

#### Scenario: Issued before this change
- **WHEN** an issued invoice has live settlement details and a snapshot without them
- **THEN** the currency, rate and rate date are shown and no converted amounts

#### Scenario: No settlement
- **WHEN** an invoice without settlement details is issued
- **THEN** the snapshot has no `settlement` key
