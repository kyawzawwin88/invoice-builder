## ADDED Requirements

### Requirement: Shared form styling
Every form rendered inside the app shell, including sign-in, register, customer, and invoice forms, SHALL be styled by the shared stylesheet `@invoice-builder/nextjs-app-shell/styles.css` using DESIGN.md tokens. Fields SHALL keep explicit labels and a visible focus indicator.

#### Scenario: Auth and customer forms are styled in every app
- **WHEN** `/login`, `/register`, or `/customers/new` is opened in any of the six apps
- **THEN** labels, fields, and the submit button use the DESIGN.md styles instead of browser defaults

#### Scenario: Keyboard focus is visible
- **WHEN** a field or button inside a form receives keyboard focus
- **THEN** a 3px primary-colour focus ring is shown
