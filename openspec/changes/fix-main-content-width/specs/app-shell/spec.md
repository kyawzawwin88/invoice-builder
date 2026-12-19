## ADDED Requirements

### Requirement: Main content fills the width beside the side nav
When the app shell renders the side navigation, the `main` element SHALL fill the whole content column beside the nav, with no maximum width and no auto inline margins. Without side navigation, `main` SHALL remain centered with a 960px maximum width.

#### Scenario: Wide screen with side nav
- **WHEN** an authenticated page is opened at 1024px or wider in any of the six apps
- **THEN** `main` width equals the viewport minus the 220px nav, the 24px gap, and the body padding

#### Scenario: Small screen
- **WHEN** the viewport is 640px or narrower
- **THEN** the nav is stacked above `main` and `main` spans the full available width

#### Scenario: Page without side nav
- **WHEN** a page without side nav, such as sign-in, is opened
- **THEN** `main` stays centered with a 960px maximum width
