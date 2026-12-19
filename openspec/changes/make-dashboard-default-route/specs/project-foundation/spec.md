## ADDED Requirements

### Requirement: Dashboard is the default route
In each of the six apps, a signed-in request to `/` SHALL redirect to `/dashboard`, the shared `HOME_PATH`. A signed-out request to `/` SHALL redirect to `/login`. The redirect SHALL NOT loop on `/login`, `/register`, or `/dashboard`.

#### Scenario: Signed-in user opens the app root
- **WHEN** a signed-in user requests `/` in any app
- **THEN** the response redirects to `/dashboard`

#### Scenario: Signed-out user opens the app root
- **WHEN** a signed-out user requests `/`
- **THEN** the response redirects to `/login`

#### Scenario: No redirect loop
- **WHEN** `/login`, `/register`, or `/dashboard` is requested
- **THEN** it is served or redirected as before, and never redirects back to `/`
