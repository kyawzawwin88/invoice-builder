## ADDED Requirements

### Requirement: Record invoice email deliveries
The system SHALL store each send of an invoice email as a delivery with its recipients, attempts, times and outcome, and SHALL show the invoice's deliveries to its owner on the invoice detail page.

#### Scenario: Successful send
- **WHEN** the owner sends an issued invoice and the email provider accepts it
- **THEN** the detail page shows a delivery marked as sent with its recipients and time, also after a reload

#### Scenario: Definite failure
- **WHEN** the email provider rejects the message or email sending is not configured
- **THEN** the delivery is shown as failed with a safe message, and no provider text or setting value is stored or shown

#### Scenario: Unclear outcome
- **WHEN** the provider cannot be reached, gives an answer that does not settle the outcome, or the attempt has had no recorded outcome for five minutes
- **THEN** the delivery is shown as unconfirmed, not as sent or failed

#### Scenario: Rejected retry of an unconfirmed delivery
- **WHEN** an unconfirmed delivery is retried and the provider rejects the retry
- **THEN** the delivery stays unconfirmed, because the earlier attempt may have been accepted

#### Scenario: Refused before sending
- **WHEN** the invoice cannot be emailed or no valid recipient is chosen
- **THEN** the existing error is shown and no delivery is stored

#### Scenario: Other user's invoice
- **WHEN** a user requests or retries deliveries of an invoice they do not own
- **THEN** the response is the same as for a missing invoice

### Requirement: Retry a failed invoice email
The owner SHALL be able to retry a failed or unconfirmed delivery. A retry SHALL add an attempt to the same delivery and use its stored recipients.

#### Scenario: Retry succeeds
- **WHEN** the owner retries a failed delivery and the provider accepts it
- **THEN** the same delivery is shown as sent, with both attempts recorded

#### Scenario: Contacts changed since the first attempt
- **WHEN** the customer's contacts change and the owner retries the delivery
- **THEN** the retry goes to the recipients stored with the delivery

#### Scenario: Invoice can no longer be emailed
- **WHEN** the invoice was voided after the failed attempt and the owner retries
- **THEN** nothing is sent and the existing refusal is shown

#### Scenario: Unconfirmed delivery past the provider's retention period
- **WHEN** an unconfirmed delivery is older than the period in which the provider recognises its idempotency key
- **THEN** no retry is offered, the server refuses one, and the page advises checking with the customer before sending again

### Requirement: Do not duplicate successful sends
The system SHALL send a delivery that succeeded only once, however often it is submitted or retried.

#### Scenario: Retry of a sent delivery
- **WHEN** a retry is requested for a delivery that is already sent
- **THEN** no email is sent and the delivery is unchanged

#### Scenario: Repeated or concurrent submission
- **WHEN** the same send is submitted twice, or two retries of one delivery run at the same time
- **THEN** the provider is called once

#### Scenario: Another send in progress
- **WHEN** the owner starts a new send while a delivery of that invoice is still sending
- **THEN** the new send is refused with a message that one is in progress

#### Scenario: Retry after an unclear outcome
- **WHEN** an unconfirmed delivery is retried through the production email provider
- **THEN** the request carries the same idempotency key and the same message as the first attempt

#### Scenario: Deliberate new send
- **WHEN** an invoice was already sent and the owner confirms a new send from the refreshed page
- **THEN** it is stored and sent as a separate delivery
