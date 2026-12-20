## ADDED Requirements

### Requirement: Connect and disconnect a provider
Each of the six apps SHALL let a signed-in user connect and disconnect a Xero, QuickBooks Online, or HubSpot account at `/customers/sync`. Connecting SHALL use the OAuth 2.0 authorization-code flow with a one-time `state`. Only the signed-in user's own connections SHALL be read or changed. A request without a valid session SHALL be redirected to `/login`. Provider tokens SHALL be stored encrypted, SHALL never be logged or shown, and SHALL be deleted on disconnect.

#### Scenario: Connect
- **WHEN** a signed-in user chooses Connect for a configured provider and approves access at the provider
- **THEN** the provider redirects back to the app with a valid `state`
- **AND** the page shows the provider as connected

#### Scenario: Provider not configured
- **WHEN** the app has no credentials for a provider
- **THEN** the page explains the provider is not configured and offers no working Connect button

#### Scenario: Invalid state
- **WHEN** the callback has a missing, expired, reused, or another user's `state`
- **THEN** no connection is saved
- **AND** the page shows an error

#### Scenario: Disconnect
- **WHEN** the user disconnects a provider
- **THEN** its connection and tokens are deleted
- **AND** customers already synced are kept

### Requirement: Map external fields to customer fields
The user SHALL be able to map provider fields to customer name, billing email, billing address, tax ID, default currency, and default payment terms. Each provider SHALL have a default mapping. The mapping SHALL be saved per connection and editable. Name and billing email SHALL stay mapped.

#### Scenario: Default mapping
- **WHEN** a provider is connected
- **THEN** its default mapping is saved and shown

#### Scenario: Edit mapping
- **WHEN** the user saves a different mapping
- **THEN** the next sync uses it

#### Scenario: Required fields
- **WHEN** the user saves a mapping with name or billing email unmapped
- **THEN** nothing is saved and the page explains why

### Requirement: Idempotent customer sync
Pressing Sync now SHALL import the provider's customers into the owner's customers in that app, applying `validateCustomer` and the duplicate rules. Each provider record SHALL be identified by `(owner, provider, external id)`. Syncing the same records again SHALL create no duplicate customers. A record that matches an existing customer by the duplicate rules SHALL be linked to it instead of creating a customer. Two overlapping syncs of one provider SHALL NOT both run.

#### Scenario: First sync
- **WHEN** the user syncs a provider with customers the app does not have
- **THEN** a customer is created for each valid record and linked to it

#### Scenario: Repeat sync
- **WHEN** the user syncs again and nothing changed
- **THEN** no customer is created or changed

#### Scenario: Match an existing customer
- **WHEN** a record has the same name or billing email as an existing customer that is not yet linked
- **THEN** it is linked to that customer and no customer is created

#### Scenario: Plan limit
- **WHEN** creating a customer would exceed the workspace plan's active customer limit
- **THEN** that record fails with a message and no customer is created

#### Scenario: Scope
- **WHEN** a sync runs
- **THEN** customers are read and written only for the signed-in user in that app

### Requirement: Visible conflict rule
When a linked customer's field was edited locally and the provider's value for it changed, the sync SHALL keep the local value and record a conflict. The sync result SHALL list each conflict with the customer, field, local value, and provider value, and the page SHALL state the rule. When the local value was not edited, the provider value SHALL be applied.

#### Scenario: Provider change, no local edit
- **WHEN** the provider value changed and the local value still equals the last synced value
- **THEN** the customer field is updated

#### Scenario: Both changed
- **WHEN** the local value was edited and the provider value changed to something different
- **THEN** the local value is kept
- **AND** the result lists the conflict with both values

### Requirement: Sync failures and retry
Each sync run SHALL be recorded with its status and per-record errors. The page SHALL show the latest run for each provider, including failed records and the reason. A failed run or run with failed records SHALL offer Retry, which repeats the sync idempotently. Provider payloads SHALL be validated with Zod; an invalid payload SHALL be reported, not saved.

#### Scenario: Record failure
- **WHEN** a provider record is invalid or cannot be saved
- **THEN** the run lists that record with the reason
- **AND** the other records are still synced

#### Scenario: Provider failure
- **WHEN** the provider cannot be reached, rejects the tokens, or returns an invalid payload
- **THEN** the run is recorded as failed with a plain message

#### Scenario: Retry
- **WHEN** the user retries after a failure
- **THEN** records already synced are unchanged and failed records are tried again
