## ADDED Requirements

### Requirement: App selection after sign-in
A signed-in user without a selected app SHALL be redirected to `/select-app` before the dashboard renders. The selection page SHALL list every app in the shared catalogue. An unknown stored value SHALL count as no selection.

#### Scenario: No selection yet
- **WHEN** a signed-in user without a selected app opens `/dashboard`
- **THEN** the request redirects to `/select-app`

#### Scenario: Existing selection
- **WHEN** a signed-in user with a selected app opens `/dashboard`
- **THEN** the dashboard renders without the selection page

### Requirement: Selection is stored and honoured
Choosing an app SHALL store the selection for the user in the shared user store and redirect to that app's `/dashboard`. The destination app SHALL apply its own session check, and an unauthenticated user SHALL be redirected to `/login`.

#### Scenario: Choosing an app
- **WHEN** a signed-in user submits an app on the selection page
- **THEN** the selection is stored and the response redirects to that app's `/dashboard`

#### Scenario: Signed out
- **WHEN** a request without a valid session opens `/select-app` or submits a selection
- **THEN** it is redirected to `/login`
