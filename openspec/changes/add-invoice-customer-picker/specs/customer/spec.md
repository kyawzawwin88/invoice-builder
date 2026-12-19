## ADDED Requirements

### Requirement: List a user's customers
The customer service SHALL list the customers owned by a user, ordered by name, each with its id, name, default currency, default payment terms, and billing address as display text. It SHALL never return another user's customers.

#### Scenario: Owner-scoped list
- **WHEN** two users have created customers and one of them is listed
- **THEN** only that user's customers are returned, ordered by name

### Requirement: Create a customer in place
Each app SHALL expose a server action that creates a customer through the existing customer service, with the same validation and field errors as `/customers/new`, but returns the created customer instead of redirecting.

#### Scenario: Created in place
- **WHEN** a signed-in user submits valid customer details through the in-place action
- **THEN** the customer is stored and returned with its defaults, and no redirect happens

#### Scenario: Same errors
- **WHEN** the submitted details are invalid
- **THEN** the returned field errors equal those of the regular create and nothing is stored
