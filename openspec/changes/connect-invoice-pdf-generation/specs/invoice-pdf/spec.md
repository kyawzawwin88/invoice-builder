## ADDED Requirements

### Requirement: Generate an invoice PDF through QStash
The system SHALL let the owner of an issued invoice request its PDF. The request SHALL go to the Go worker through QStash and SHALL contain only stored issued values.

#### Scenario: Request a PDF
- **WHEN** the owner requests a PDF of an issued invoice that has none
- **THEN** a pending job is stored and one `invoice.pdf.requested` event is published

#### Scenario: Invoice that cannot have a PDF
- **WHEN** a PDF is requested for a draft, a void invoice, or an invoice without a stored snapshot, number or dates
- **THEN** the request is refused with a message, and no job or event is created

#### Scenario: Invoice of another user
- **WHEN** a user requests a PDF of an invoice they do not own
- **THEN** the answer is the same as for an invoice that does not exist, and no job or event is created

### Requirement: Track the PDF job
The invoice detail page SHALL show whether the PDF is pending, ready or failed.

#### Scenario: Ready
- **WHEN** the worker's generated answer is applied
- **THEN** the job is ready and the page offers the download

#### Scenario: Failed
- **WHEN** the worker answers that rendering failed, or the request could not be published
- **THEN** the job is failed, and the page shows a safe message and a retry control

#### Scenario: No answer
- **WHEN** a job has been pending for 5 minutes
- **THEN** it is shown as failed and can be retried

### Requirement: Handle retries safely
Repeated requests and deliveries SHALL NOT create a second job, replace a ready PDF, or change a newer attempt.

#### Scenario: Concurrent requests
- **WHEN** the owner submits the request twice at the same time
- **THEN** one job exists and one event is published

#### Scenario: Retry a failed job
- **WHEN** the owner retries a failed job
- **THEN** the same job becomes pending with a new attempt, and one event is published

#### Scenario: Duplicate delivery
- **WHEN** QStash delivers the same answer twice
- **THEN** it is applied once and both deliveries get a success response

#### Scenario: Late answer from an earlier attempt
- **WHEN** an answer arrives for an attempt that a retry has replaced
- **THEN** the job does not change

#### Scenario: Answer cannot be published
- **WHEN** the worker cannot publish its answer
- **THEN** it returns an error status so that QStash redelivers the request

### Requirement: Verify queue messages
The worker and the callback route SHALL verify the QStash signature against the raw body and their own URL, and SHALL validate the payload, before acting on it.

#### Scenario: Unsigned or forged message
- **WHEN** the signature is missing or invalid
- **THEN** the response is 401 and nothing changes

#### Scenario: Invalid payload
- **WHEN** a signed message does not match the event contract
- **THEN** the response is 400 and nothing changes

#### Scenario: Oversized message
- **WHEN** a message is larger than the 1 MB limit
- **THEN** it is refused without being processed

### Requirement: Authorize downloads
The system SHALL return an invoice PDF only to the signed-in owner of the invoice, in the app that owns the invoice.

#### Scenario: Owner downloads
- **WHEN** the owner downloads a ready PDF
- **THEN** the PDF is returned as an attachment that shared caches do not store

#### Scenario: Not available
- **WHEN** the invoice does not exist, belongs to another user, is void, or has no ready PDF
- **THEN** the response is 404 and does not say which case applies

#### Scenario: Signed out
- **WHEN** there is no valid session
- **THEN** no PDF is returned
