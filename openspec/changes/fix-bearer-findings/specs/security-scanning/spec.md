## ADDED Requirements

### Requirement: The Bearer scan passes
The repository SHALL have no Bearer 2.1.3 SAST finding of critical, high, or medium severity. The scan MUST NOT be weakened by skipping paths, disabling rules for the repository, lowering the reported severities, or adding a fingerprint ignore file. An inline suppression SHALL be used only for a verified false positive that cannot reasonably be removed in code, SHALL name one rule, and SHALL state the reason beside it.

#### Scenario: Whole repository scan
- **WHEN** Bearer 2.1.3 scans the whole repository with the `sast` scanner for critical, high, and medium severities
- **THEN** it reports no findings and exits with code 0

### Requirement: Theme applies before first paint
The app shell and the centered shell SHALL server-render the theme script so that the browser executes it unchanged before first paint. The script SHALL contain only constant source text and no request or user data.

#### Scenario: Stored dark theme
- **WHEN** a page is server-rendered and the `ib-theme` cookie is `dark`
- **THEN** the script in the delivered HTML is valid JavaScript and sets the dark theme on the document root before the page content is painted

### Requirement: Security fixes preserve behaviour
Resolving the findings SHALL NOT change the results of the client portal payment action, the customer sync provider adapters, the local payment provider, or the impeccable ignore matcher.

#### Scenario: Provider without a secret
- **WHEN** a customer sync provider has a client ID and no client secret
- **THEN** the adapter reports that it is not configured

#### Scenario: Declined local payment method
- **WHEN** the setup token is `tok_decline`
- **THEN** the saved method is declined when it is charged, and any other valid token is charged successfully

#### Scenario: Portal payment without a token
- **WHEN** the portal payment form has no text `setupToken`
- **THEN** the payment service receives an empty token

#### Scenario: Ignore pattern matching
- **WHEN** an ignore pattern contains wildcards, alternatives, or characters that are special in regular expressions
- **THEN** it matches the same paths as before the change
