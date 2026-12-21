## ADDED Requirements

### Requirement: Payment behaviour summary
The Payment behaviour tab SHALL show average days to pay, on-time rate, invoices paid late and the last payment once the customer has three paid invoices.

#### Scenario: Not enough history
- **WHEN** the customer has fewer than three paid invoices
- **THEN** the card shows how many of the three it has

### Requirement: Autopay actions follow its state
The autopay card SHALL offer only the actions that the current state allows.

#### Scenario: No payment method
- **WHEN** no payment method is saved
- **THEN** the only action is to set one up

#### Scenario: Payment method saved
- **WHEN** a payment method is saved
- **THEN** the user can replace it, and turn autopay on or off after a confirmation

### Requirement: Consent before a payment method is saved
The setup drawer SHALL save a payment method only with explicit consent.

#### Scenario: Consent missing
- **WHEN** the user saves without agreeing to automatic charging
- **THEN** nothing is saved and the drawer shows the error beside the consent box
