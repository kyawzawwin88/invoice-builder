## ADDED Requirements

### Requirement: Login first in every app
Every app SHALL require a valid session for all routes except `/login`, `/register`, and static assets. A request without a valid session SHALL be redirected to `/login` before any app content renders. The gate SHALL be provided by the shared package `@invoice-builder/nextjs-auth`.

#### Scenario: Signed-out user opens the app entry
- **WHEN** a request without a valid session opens `/` in any of the six apps
- **THEN** it is redirected to `/login` and the login form is shown

#### Scenario: Signed-out user opens another app route
- **WHEN** a request without a valid session opens any non-auth route, such as a customer page, in any app
- **THEN** it is redirected to `/login`

#### Scenario: Auth pages stay reachable
- **WHEN** a request without a valid session opens `/login` or `/register`
- **THEN** the page renders without a redirect

#### Scenario: Signed-in user opens login
- **WHEN** a request with a valid session opens `/login` or `/register`
- **THEN** it is redirected to the app home

### Requirement: Shared login and register pages
The login and register pages, including form wiring and post-auth redirects, SHALL be provided by `@invoice-builder/nextjs-auth`. App route files SHALL only wire the shared pages and supply app identity.

#### Scenario: Same behaviour in every app
- **WHEN** a user registers or signs in through any of the six apps
- **THEN** the same shared page and server actions handle the request

### Requirement: Single sign-on across apps
One registered account SHALL be able to sign in to all six apps, and a session created in one app SHALL be accepted by the others when they share the configured user and session store.

#### Scenario: Register once, use every app
- **WHEN** a user registers in one app
- **THEN** the same email and password sign in to each of the other apps

#### Scenario: Session carries across apps
- **WHEN** a user signs in to one app and then opens another app on the same host
- **THEN** the other app accepts the session and shows its content without a second sign-in
