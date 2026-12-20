## ADDED Requirements

### Requirement: Send a portal login link
A workspace user SHALL be able to email a customer of theirs a secure login link to the client portal, through the existing notifier.

#### Scenario: Link sent
- **WHEN** the user sends a portal link for a customer that has an email address
- **THEN** a link is created, emailed to that address, and listed on the customer page

#### Scenario: No email address
- **WHEN** the customer has no email address
- **THEN** no link is created and the user is told the customer needs an email address

#### Scenario: Another workspace's customer
- **WHEN** the user sends a link for a customer that is not in their workspace
- **THEN** it is not found and nothing is created or sent

### Requirement: Tokens are stored hashed, expire and can be revoked
The system SHALL store only a SHA-256 hash of each link token. A link SHALL expire 7 days after it is sent and SHALL be revocable by a workspace user. Expired and revoked links SHALL NOT open the portal, and revoking a link SHALL end the sessions it started.

#### Scenario: Only a hash is stored
- **WHEN** a link is created
- **THEN** the stored record holds the token's SHA-256 hash and never the token

#### Scenario: Expired link
- **WHEN** a link older than 7 days is opened
- **THEN** no session starts and the portal shows that the link is invalid or expired

#### Scenario: Revoked link
- **WHEN** a revoked link is opened, or a session of a link is used after the link is revoked
- **THEN** the portal is not shown

#### Scenario: Unknown token
- **WHEN** a token that was never issued is opened
- **THEN** no session starts

### Requirement: View invoices and statement
A portal session SHALL show the customer's issued invoices and their open-invoice statement, and nothing else.

#### Scenario: Own data only
- **WHEN** a customer opens the portal
- **THEN** they see only invoices of their own customer record in their own workspace, never drafts

#### Scenario: No session
- **WHEN** the portal is opened without a valid session
- **THEN** no customer data is read or shown

### Requirement: Pay an open invoice
A portal session SHALL be able to pay an open invoice of its own customer through the existing payments package and provider port.

#### Scenario: Paid
- **WHEN** the customer submits a provider token for an open invoice that has an amount
- **THEN** the invoice is charged once and marked paid

#### Scenario: Replay
- **WHEN** the same token is submitted again for the same invoice
- **THEN** the provider is not charged again

#### Scenario: Declined
- **WHEN** the provider declines the charge
- **THEN** the invoice stays open and the customer is told, and may retry with a new token

#### Scenario: Not theirs
- **WHEN** the customer submits an invoice id that belongs to another customer or workspace
- **THEN** it is not found and nothing is charged

#### Scenario: Not open
- **WHEN** the invoice is a draft or already paid
- **THEN** nothing is charged

### Requirement: Portal sessions never grant workspace access
A portal session SHALL use its own cookie and SHALL NOT be accepted by any workspace-user authorization check.

#### Scenario: Separate cookie
- **WHEN** a request carries only the portal cookie
- **THEN** workspace pages and actions redirect to sign-in
