## ADDED Requirements

### Requirement: Send due payment reminders
The system SHALL, on a signed scheduled run, email the customer one reminder for each issued invoice whose reminder day is the current UTC day and which still has a balance, using the values read immediately before sending.

#### Scenario: Reminder after a partial payment
- **WHEN** a partly paid issued invoice reaches its reminder day
- **THEN** one email states its number, due date and remaining balance, to the customer's saved recipients, without an attachment

#### Scenario: Nothing to remind
- **WHEN** an invoice is paid, void or a draft, has no reminder, or its reminder day is not today
- **THEN** no email is sent

#### Scenario: Paid or voided during the run
- **WHEN** an invoice is paid or voided after it was selected and before it is read again
- **THEN** no email is sent

#### Scenario: Unsigned request
- **WHEN** a request has no valid QStash signature
- **THEN** it is refused and nothing runs

#### Scenario: One failure among owners
- **WHEN** one invoice cannot be handled or has no valid recipient
- **THEN** the other reminders are still sent, each from its own owner's data, and the result holds counts only

### Requirement: Send each reminder at most once
The system SHALL store a reminder under its invoice and reminder day before calling the email provider, and SHALL NOT send it again.

#### Scenario: Repeated, concurrent or redelivered run
- **WHEN** the run happens more than once on one day
- **THEN** the provider is called once per invoice

#### Scenario: Failed or unconfirmed reminder
- **WHEN** a reminder failed or its outcome is unknown
- **THEN** a later run does not send it again and does not report a new failure

#### Scenario: Another email in progress
- **WHEN** another email of the invoice is being sent
- **THEN** nothing is stored for the reminder and a later run on that day sends it

### Requirement: Show reminders without retry
The invoice page SHALL show a reminder delivery as a payment reminder, and the system SHALL NOT retry it.

#### Scenario: Reminder on the invoice page
- **WHEN** the owner views an invoice with a reminder delivery
- **THEN** it is labelled as a payment reminder and no retry is offered

#### Scenario: Forged retry request
- **WHEN** a retry is requested for a reminder delivery
- **THEN** the server refuses it and sends nothing
