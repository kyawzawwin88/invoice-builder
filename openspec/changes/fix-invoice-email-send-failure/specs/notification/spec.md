## ADDED Requirements

### Requirement: Notification transport validation
`NOTIFICATION_TRANSPORT` SHALL accept `recording`, `mailpit` and `resend`. An unset or empty value SHALL select Resend. Any other value SHALL make sending fail with a message that names `NOTIFICATION_TRANSPORT` and the accepted values, and SHALL NOT select an adapter. The message SHALL NOT repeat the configured value.

#### Scenario: Misspelled transport
- **WHEN** a user sends an invoice email while `NOTIFICATION_TRANSPORT` is `mailput` and the Resend settings are present
- **THEN** no request is made to any mail service, and the page shows an error that names `NOTIFICATION_TRANSPORT` and the accepted values

#### Scenario: Explicit or default Resend
- **WHEN** `NOTIFICATION_TRANSPORT` is `resend`, empty or unset, and the Resend settings are present
- **THEN** the message goes through the Resend adapter

### Requirement: Mail service connection failure
When a mail service cannot be reached, sending SHALL fail with a message that says which service could not be reached. The Mailpit message SHALL name `MAILPIT_URL`. The error SHALL NOT expose the runtime's network error text, a credential or a configured value.

#### Scenario: Mailpit is not running
- **WHEN** a user sends an invoice email through Mailpit and the connection fails
- **THEN** the page shows that the local mail server could not be reached and names `MAILPIT_URL`, and does not show "fetch failed"

#### Scenario: Provider is unreachable
- **WHEN** a user sends an invoice email through Resend and the connection fails
- **THEN** the page shows that the email provider could not be reached, and does not show "fetch failed" or the API key
