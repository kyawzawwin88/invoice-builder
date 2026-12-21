## ADDED Requirements

### Requirement: Login page shows only a centered login panel
The `/login` page in every app SHALL render only the sign-in panel, centered horizontally and vertically in the viewport. It SHALL NOT render the left navigation or its contents (app links, brand, theme toggle, app switcher, logout).

#### Scenario: Login page content
- **WHEN** an unauthenticated user opens `/login` in any app
- **THEN** the page shows the sign-in panel centered in the viewport and no navigation landmark or left navigation content

#### Scenario: Other pages keep the navigation
- **WHEN** a user opens any page other than `/login` that uses the app shell
- **THEN** the left navigation renders as before
