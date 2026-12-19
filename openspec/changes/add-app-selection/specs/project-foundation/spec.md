## ADDED Requirements

### Requirement: Header app switcher
Authenticated pages in every app SHALL show a keyboard-accessible dropdown in the shell header that lists every catalogue app and marks the current one. Choosing an app SHALL update the stored selection and navigate to the destination app's `/dashboard`. Login and register pages SHALL keep the plain app links.

#### Scenario: Dropdown lists apps
- **WHEN** an authenticated page renders
- **THEN** the header dropdown lists all catalogue apps and marks the current app with `aria-current`

#### Scenario: Switching apps
- **WHEN** the user picks another app in the dropdown
- **THEN** the selection is stored and the user lands on that app's `/dashboard`
