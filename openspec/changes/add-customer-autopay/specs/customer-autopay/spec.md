## ADDED Requirements

### Requirement: Save a payment method with consent
A user SHALL be able to save a payment method for one of their customers through the payment provider, and SHALL explicitly consent to automatic charging before autopay turns on. Without the consent the method SHALL NOT be saved.

#### Scenario: Saved with consent
- **WHEN** the user submits a provider token and ticks the consent box
- **THEN** the provider's references and a consent record (who, when, wording) are saved and autopay is on

#### Scenario: Setup in the app
- **WHEN** the user chooses "Set up payment method" on the customer page
- **THEN** the page obtains a setup token from the payment provider (the local adapter in development), shows it read-only, and the user saves it with the consent box

#### Scenario: No consent
- **WHEN** the user submits a token without ticking the consent box
- **THEN** nothing is saved and the form asks for the consent

#### Scenario: Another user's customer
- **WHEN** the user submits for a customer that is not theirs
- **THEN** the page is not found and nothing is saved

### Requirement: No card details in our data
The system SHALL store only the provider's customer and payment-method references, the consent record, the autopay flag and charge attempts. It SHALL NOT store or accept a card number, expiry or security code.

#### Scenario: Card number refused
- **WHEN** the submitted value is a card number instead of a provider token
- **THEN** it is rejected and nothing is saved

#### Scenario: Stored shape
- **WHEN** a method is saved
- **THEN** the stored record holds only references, consent, flag and dates, and not the setup token

### Requirement: Recurring invoices are charged automatically
When autopay is on for a customer, a due recurring invoice for that customer SHALL be charged to the saved payment method for its billing period. When autopay is off or was never set up, nothing SHALL be charged.

#### Scenario: Charged when on
- **WHEN** a recurring invoice is due and its customer has autopay on
- **THEN** one charge is made for the invoice amount and currency and the schedule moves to its next period

#### Scenario: Scheduled without a click
- **WHEN** a QStash schedule calls the signed autopay-run route
- **THEN** the due schedules of every owner are charged, each owner on their own data, and a call without a valid QStash signature runs nothing

#### Scenario: Schedule set up on the customer page
- **WHEN** the user saves a recurring invoice on one of their customers' pages
- **THEN** a schedule for that customer is created for the user, and a customer that is not theirs is refused

#### Scenario: Not charged when off
- **WHEN** a recurring invoice is due and its customer has autopay off
- **THEN** no charge is made and the schedule stays due

### Requirement: A charge happens at most once
Each invoice and billing period SHALL have one charge key, enforced by a unique index, and the key SHALL be the provider's idempotency key. Retrying, repeating or concurrently running the charge for the same key SHALL NOT charge twice.

#### Scenario: Repeated run
- **WHEN** the run is executed twice, or six times concurrently, for the same due invoice
- **THEN** the provider receives one charge

#### Scenario: Run stopped halfway
- **WHEN** an earlier run claimed the key but did not settle it
- **THEN** the next run finishes it with the same key and the provider charges once

#### Scenario: Next period
- **WHEN** the same invoice falls due in a later period
- **THEN** it is charged once for that period

### Requirement: A retry repeats the original charge
The inputs of a charge (payment method reference, provider customer reference, amount and currency) SHALL be stored when the charge is first claimed, and every retry for the same key SHALL send exactly those stored inputs, whatever the customer's current method is. The local provider SHALL derive its outcome from the key and inputs alone, with no memory of earlier calls.

#### Scenario: Method replaced between attempt and retry
- **WHEN** a charge is left pending and the customer's payment method is replaced before the retry
- **THEN** the retry charges the stored method with the stored amount, not the new method

#### Scenario: Restart after the provider charged
- **WHEN** the provider charged but the process stopped before the database settled it, and a new process with fresh provider and service instances retries
- **THEN** the provider is not charged again and the attempt settles with the same charge reference

### Requirement: Failed charges notify and autopay can be turned off
A failed charge SHALL leave an in-app notice for the user on the customer page, once per failed charge key. The user SHALL be able to turn autopay off at any time, which stops further charges and keeps the saved method and consent record.

#### Scenario: Declined charge
- **WHEN** the provider declines a charge
- **THEN** the attempt is recorded as failed and one notice shows on the customer page, however often the run is retried

#### Scenario: Turned off
- **WHEN** the user turns autopay off
- **THEN** later due invoices for the customer are not charged
