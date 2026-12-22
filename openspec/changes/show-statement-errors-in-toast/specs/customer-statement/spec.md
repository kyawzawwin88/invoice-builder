## ADDED Requirements

### Requirement: Statement failures are shown in a Toast
Each of the six apps SHALL show a failed statement generation, retry or email on the customer page in the shared liquid glass error `Toast`, announced as an alert, and SHALL NOT show the error text inline in the statement panel. The panel SHALL keep the Failed badge and Retry for a failed statement, and Download PDF when a PDF exists. One failure SHALL show one Toast.

#### Scenario: Sending fails
- **WHEN** a user emails a statement and the email cannot be sent
- **THEN** one error Toast says that sending the statement failed and why, the panel shows no inline error text, and Retry and Download PDF are offered

#### Scenario: Generation fails while the page refreshes
- **WHEN** a statement that is being generated becomes failed
- **THEN** one error Toast says that generating the statement failed and why, and the panel offers Retry

#### Scenario: Action rejected without a stored failure
- **WHEN** a statement action returns an error and the stored statement does not become failed
- **THEN** one error Toast shows that error

#### Scenario: Retry fails again
- **WHEN** a user presses Retry and the same failure happens again
- **THEN** a new error Toast is shown, even when the message is the same

#### Scenario: Dismissed
- **WHEN** the Toast is dismissed or times out
- **THEN** it does not return for the same failure while the user stays on the page, and the Failed badge and Retry remain

#### Scenario: Page opened on a failed statement
- **WHEN** a user opens the customer's statement panel and the latest statement has failed
- **THEN** the error Toast says what failed, and the panel offers Retry
