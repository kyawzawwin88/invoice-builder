## ADDED Requirements

### Requirement: Email the issued invoice PDF
A signed-in user SHALL be able to email an issued invoice they own from its detail page. The message SHALL attach the invoice's stored, ready PDF, and its subject and body SHALL use the stored issued values.

#### Scenario: Send an issued invoice
- **WHEN** the owner confirms sending an issued invoice whose PDF is ready
- **THEN** one email is sent with that PDF attached as `application/pdf` under its download filename, and the page lists who received it

#### Scenario: Customer edited after issue
- **WHEN** the customer's name changes after the invoice was issued and the owner sends the invoice
- **THEN** the subject and body show the name, number, due date and total stored when it was issued

#### Scenario: Mail service fails
- **WHEN** the mail service rejects the message or cannot be reached
- **THEN** the page shows the existing safe error and does not report the invoice as sent

#### Scenario: Local delivery
- **WHEN** `NOTIFICATION_TRANSPORT` is `mailpit` and the owner sends an issued invoice
- **THEN** Mailpit receives one message with the chosen To and CC recipients and an attachment whose bytes equal the stored PDF

### Requirement: Refuse invoices that cannot be emailed
The server SHALL refuse to email a draft, a void invoice, or an invoice without a ready PDF, and nothing SHALL be sent. An invoice or customer of another user SHALL be treated as not found.

#### Scenario: PDF not ready
- **WHEN** the owner tries to send an issued invoice whose PDF was never generated, is pending or has failed
- **THEN** nothing is sent and the page says that the PDF must be generated first

#### Scenario: Draft or void invoice
- **WHEN** a send is submitted for a draft or a void invoice
- **THEN** nothing is sent, an error is returned, and neither the detail page nor the edit page offers the send control for it

#### Scenario: Invoice of another user
- **WHEN** a user submits a send for an invoice they do not own
- **THEN** the answer is the same as for an invoice that does not exist, and nothing is sent

### Requirement: Review the billing recipient
Before an invoice email is sent, the page SHALL show the To and CC addresses that will receive it, the invoice number and the attachment filename, and SHALL require confirmation.

#### Scenario: Review and confirm
- **WHEN** the user presses the send control
- **THEN** a dialog shows the recipients as currently chosen, the invoice number and the attachment filename, and nothing is sent until the user confirms

#### Scenario: Cancel
- **WHEN** the user cancels the dialog
- **THEN** nothing is sent and the recipient choices are kept

#### Scenario: Customer without contacts
- **WHEN** the customer has no contacts
- **THEN** the review shows the customer's billing email as the only recipient
