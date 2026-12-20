## ADDED Requirements

### Requirement: Customer and invoice forms use liquid glass inputs
The customer form, the contact form, and the invoice editor SHALL render every text input, select, textarea, and submit button through the shared app-shell glass components (`GlassInput`, `GlassSelect`, `GlassTextarea`, `GlassButton`), each a `LiquiGlass` surface around the real native control. The form container, labels, and field errors SHALL use `--lq-*` / `--ib-*` tokens only, in the light and dark themes, in all six apps.

#### Scenario: Controls sit on glass
- **WHEN** the customer form, contact form, or invoice editor renders in the light or dark theme
- **THEN** every input, select, and textarea is a native element inside a `LiquiGlass` field surface, and every submit button is a `GlassButton`

#### Scenario: Form behaviour is unchanged
- **WHEN** a user fills, validates, and submits one of these forms
- **THEN** labels, `aria-invalid`, `aria-describedby`, error alerts, values, and the submitted `FormData` behave exactly as before

#### Scenario: One shared implementation
- **WHEN** an app renders these forms
- **THEN** the glass components and styles come from the shared app-shell package, with no copies in an app

### Requirement: Glass form controls are accessible
Glass form controls SHALL stay at least 44 px tall, show a visible 3 px `--lq-accent` focus ring in both themes, mark an invalid field with a `--ib-danger` outline besides its error text, and keep AA text contrast.

#### Scenario: Focus and invalid state
- **WHEN** a control has keyboard focus, or has `aria-invalid="true"`
- **THEN** the accent focus ring is visible, or the danger outline is shown, in the light and dark themes
