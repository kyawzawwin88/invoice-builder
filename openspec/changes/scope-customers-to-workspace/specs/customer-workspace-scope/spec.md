## ADDED Requirements

### Requirement: Customers are scoped to the workspace and app
Every customer read and write SHALL apply only to customers owned by the signed-in workspace within the owning app.

#### Scenario: Read another workspace's customer
- **WHEN** a signed-in user requests a customer id that belongs to another workspace
- **THEN** the response is identical to a request for a missing id

#### Scenario: Write to another workspace's customer
- **WHEN** a signed-in user updates, archives, unarchives or deletes a customer that belongs to another workspace
- **THEN** the request is treated as not found and the customer is unchanged

#### Scenario: Lists show only own customers
- **WHEN** a signed-in user lists or searches customers
- **THEN** only customers of that workspace in the current app are returned

#### Scenario: Another app's customers
- **WHEN** the same workspace requests a customer id that exists only in another app
- **THEN** the response is identical to a request for a missing id

### Requirement: Unauthenticated requests are rejected on the server
Customer pages and actions SHALL reject a request without a valid session before reading or writing any customer data.

#### Scenario: Action without a session
- **WHEN** a customer action runs without a valid session
- **THEN** the user is redirected to sign in and no customer data is read or written

### Requirement: Foreign ids are not disclosed
The system SHALL NOT reveal that a customer id exists in another workspace.

#### Scenario: Foreign id response
- **WHEN** a signed-in user requests another workspace's customer by id
- **THEN** the response is not found, never forbidden
