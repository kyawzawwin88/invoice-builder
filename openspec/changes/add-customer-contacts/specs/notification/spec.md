## ADDED Requirements

### Requirement: Send invoice email
A signed-in user SHALL be able to send a draft invoice by email from the invoice page. The message SHALL have a plain subject and body, with no attachment. A draft invoice or customer of another user SHALL be treated as not found.

#### Scenario: Send a draft
- **WHEN** the user sends a draft invoice from its page
- **THEN** a plain-text email is sent and the page lists who received it

### Requirement: Invoice email recipients
The recipients SHALL start from the saved To/CC choice of each contact of the invoice's customer. The user SHALL be able to change each contact to To, CC or Not sent for one send only. At least one To recipient SHALL be required. A customer without contacts SHALL receive the email at its billing email.

#### Scenario: Send to defaults
- **WHEN** the user sends without changing any choice
- **THEN** the email goes to the contacts saved as To, with the contacts saved as CC in CC, and the page lists them

#### Scenario: Override for one send
- **WHEN** the user changes a contact's choice and sends
- **THEN** the email follows the changed choices and the saved defaults are unchanged

#### Scenario: No To recipient
- **WHEN** the choices leave no To recipient
- **THEN** nothing is sent and the page shows an error

### Requirement: Notification transport
Sending SHALL go through a `Notifier` port. A production adapter SHALL be configured from `NOTIFICATION_RESEND_API_KEY` and `NOTIFICATION_FROM`. When either is missing, sending SHALL fail with a message that names the missing variable and nothing else. Neither value SHALL appear in an error, a log or a response. When `NOTIFICATION_TRANSPORT` is `recording`, messages SHALL be recorded in memory and not sent.

#### Scenario: Missing configuration
- **WHEN** a user sends while `NOTIFICATION_RESEND_API_KEY` is unset
- **THEN** the page shows that email sending is not configured, naming the variable, and the rest of the app works

#### Scenario: Provider rejects the message
- **WHEN** the provider answers with an error status
- **THEN** the page shows the HTTP status and no provider text or credential
