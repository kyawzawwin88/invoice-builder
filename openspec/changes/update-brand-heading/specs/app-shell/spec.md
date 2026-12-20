## ADDED Requirements

### Requirement: Left-nav brand heading is prominent
The left navigation SHALL show the "Invoice Builder" label as a bold, accent-colored heading in its own brand section at the top of the nav, separated from the app switcher and nav links, in every app and theme.

#### Scenario: Brand is a heading in its own section
- **WHEN** the left navigation renders
- **THEN** a heading named "Invoice Builder" sits inside a dedicated brand section that precedes the app switcher and nav links

#### Scenario: Brand is bold and eye-catching
- **WHEN** the brand heading is styled
- **THEN** its font weight is at least 700, its size is larger than nav item text, and its color is the accent token

#### Scenario: Brand stays readable in both themes
- **WHEN** the light or dark theme is active
- **THEN** the brand color meets WCAG AA contrast against the nav surface

#### Scenario: Landmarks keep their labels
- **WHEN** the shell renders
- **THEN** the nav landmark stays labelled "Invoice Builder" and the app navigation stays labelled "Invoice Builder apps"
