## ADDED Requirements

### Requirement: Montserrat typography
Every screen of all six apps SHALL render headings, body text, and controls in Montserrat, loaded once by shared package code, with the system sans-serif stack (`system-ui, -apple-system, "Segoe UI", sans-serif`) as the fallback.

#### Scenario: Montserrat is the app-wide font
- **WHEN** any page of any of the six apps is rendered
- **THEN** the computed `font-family` lists Montserrat first, followed by `system-ui, -apple-system, "Segoe UI", sans-serif`
- **AND** buttons and form fields inherit that font

#### Scenario: Font is loaded once by the shared package
- **WHEN** an app root layout renders
- **THEN** it uses the shared `RootDocument`, and no app loads or bundles its own copy of the font
