## ADDED Requirements

### Requirement: Stored messages are matched without backtracking

Showing a stored message in the reader's language SHALL NOT use a regular expression whose running time grows faster than linearly with the length of the stored message. The CodeQL query `js/polynomial-redos` SHALL report no finding for this code, and the finding MUST NOT be suppressed or dismissed.

#### Scenario: Repeated phrase
- **WHEN** a stored message repeats ". It was already synced from another " thousands of times, with or without a final " record."
- **THEN** the message is processed in time proportional to its length

### Requirement: Stored messages keep their displayed text

Replacing the expressions SHALL NOT change the text shown for any stored message.

#### Scenario: Wrapped reasons
- **WHEN** a sync failure stores one or more reasons followed by ". It was already synced from another Xero record."
- **THEN** the reasons and the sentence are each shown in the reader's language and with the app's term

#### Scenario: Repeated or incomplete phrase
- **WHEN** the phrase occurs more than once, the reasons are empty, the text contains line breaks, or the final " record." is missing or overlaps the phrase
- **THEN** the message is split at the same place as before, or is treated as not wrapped as before

#### Scenario: Template values
- **WHEN** a stored message matches a template with no, one, or several placeholders
- **THEN** each placeholder receives the same value as before, and the first matching template is used

#### Scenario: Unknown message
- **WHEN** a stored message matches no template
- **THEN** it is shown as stored
