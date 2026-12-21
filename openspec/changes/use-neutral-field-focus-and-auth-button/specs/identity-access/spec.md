## ADDED Requirements

### Requirement: Readable sign-in and registration button
The submit buttons on `/login` and `/register` SHALL use the neutral button, with a text contrast of at least 4.5:1 in light and dark mode, including on hover.

#### Scenario: Accessibility check
- **WHEN** an automated accessibility check runs on `/login` or `/register`
- **THEN** it reports no colour contrast violation
