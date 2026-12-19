## ADDED Requirements

### Requirement: Create a customer
Each of the six apps SHALL let a signed-in user create a customer at `/customers/new` with a name, billing email, billing address, tax ID, default currency, and default payment terms. A successful create SHALL store the customer and redirect to its edit page.

#### Scenario: Successful create
- **WHEN** a signed-in user submits valid customer details
- **THEN** a customer document is stored with the submitted values, the user's id as owner, and creation and update times
- **AND** the user is redirected to the edit page of the new customer

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/customers/new` or submits the form
- **THEN** it is redirected to `/login` and nothing is stored

### Requirement: Edit a customer
A signed-in user SHALL be able to edit any field of their own customer at `/customers/[id]/edit`. The page SHALL show the saved values, including after a reload. A successful save SHALL persist the new values, keep the owner and creation time, and update the update time.

#### Scenario: Edit and reload
- **WHEN** a signed-in user changes a field of their customer and saves
- **THEN** the new value is stored
- **AND** reloading the edit page shows the saved values

#### Scenario: Unknown or malformed id
- **WHEN** the id in the edit route is not a valid identifier or matches no customer
- **THEN** the response is 404

### Requirement: Required and bounded fields
The system SHALL trim every value and enforce these rules in the service layer: name and billing email required; billing address line 1 and country required; other address parts and tax ID optional. Invalid input SHALL store nothing, return an error beside each failing field, and keep the entered values.

#### Scenario: Missing required fields
- **WHEN** the name, billing email, address line 1, or country is blank
- **THEN** an error is returned for each blank field
- **AND** no customer is stored or changed

#### Scenario: Invalid email
- **WHEN** the billing email is malformed
- **THEN** an error is returned for that field and nothing is stored

### Requirement: Field formats and limits
Name and each address part SHALL be at most 200 characters, billing email a valid address of at most 254 characters, and tax ID free text of at most 50 characters.

#### Scenario: Over-long value
- **WHEN** a value exceeds its limit
- **THEN** an error is returned for that field and nothing is stored

### Requirement: Currency and payment terms
Default currency SHALL be one of a fixed list of ISO 4217 codes. Default payment terms SHALL be a whole number of days net from 0 to 365, defaulting to 30 when left blank.

#### Scenario: Invalid currency or terms
- **WHEN** the currency is not in the list, or the terms are not a whole number from 0 to 365
- **THEN** an error is returned for that field and nothing is stored

#### Scenario: Optional fields and default terms
- **WHEN** tax ID, address line 2, city, region, postal code, and payment terms are left blank
- **THEN** the customer is stored with empty optional fields and 30 days net

### Requirement: Customer ownership
A customer SHALL belong to the signed-in user who created it. Reads and updates SHALL be scoped to the owner, so another user's customer SHALL be treated as not found. Workspace scoping is out of scope.

#### Scenario: Another user's customer
- **WHEN** a signed-in user opens or submits the edit page of a customer owned by someone else
- **THEN** the response is 404 and the customer is unchanged

### Requirement: Per-app customer data
Customer rules and data access SHALL live in the owning app's `customer` domain with no import from another app. Customer records SHALL be stored only in the app's own MongoDB database, `<MONGODB_DB>_<app id>`, in collection `customers`. Customer field values SHALL NOT be logged.

#### Scenario: Isolation between apps
- **WHEN** a customer is created in one app
- **THEN** it is not readable or editable through any other app
- **AND** the architecture checks report no cross-app import

### Requirement: Navigation to customer pages
Each app's dashboard SHALL link to `/customers/new`. List, search, and detail pages are out of scope.

#### Scenario: Dashboard link
- **WHEN** a signed-in user opens the dashboard
- **THEN** a "New customer" link to `/customers/new` is shown
