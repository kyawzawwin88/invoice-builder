## ADDED Requirements

### Requirement: Invoice editor add-customer control is a glass Button
This extends "Customer and invoice forms use liquid glass inputs" from `use-glass-form-inputs`. The invoice editor SHALL render its "Add new customer" control as the shared `GlassButton` around a native `<button type="button">`, in every app, with no new design tokens.

#### Scenario: Control is a glass Button
- **WHEN** the invoice editor renders
- **THEN** "Add new customer" is a native button inside a `GlassButton` surface with that accessible name

#### Scenario: Behaviour is unchanged
- **WHEN** a user activates "Add new customer"
- **THEN** the inline customer form appears and the invoice form is not submitted
