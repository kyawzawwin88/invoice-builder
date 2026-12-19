## ADDED Requirements

### Requirement: Registration with encrypted credentials
The system SHALL let a visitor register with an email and password. The email SHALL be validated as an address of at most 254 characters and the password SHALL be 8 to 128 characters. The password SHALL be stored only as an argon2id hash. The email SHALL be stored only as AES-256-GCM ciphertext plus an HMAC-SHA-256 blind index of the trimmed, lowercased email, under a unique index. No plaintext email or password SHALL be stored.

#### Scenario: Valid registration
- **WHEN** a visitor registers with a valid email and password
- **THEN** exactly one user document is created
- **AND** it contains no plaintext email and no plaintext password
- **AND** the password hash verifies against the submitted password

#### Scenario: Duplicate email by case or whitespace
- **WHEN** a visitor registers an email that differs from an existing one only by letter case or surrounding whitespace
- **THEN** registration is rejected with an error
- **AND** no second user is created

#### Scenario: Invalid input
- **WHEN** a visitor submits a malformed email or a password shorter than 8 characters
- **THEN** registration is rejected and nothing is stored

### Requirement: Generic sign-in with database session
The system SHALL sign a user in through one generic login form. A successful sign-in SHALL create a session document holding the SHA-256 hash of an opaque random token of at least 32 bytes, the user id, a creation time, and an expiry time, and SHALL set the token in a cookie that is HttpOnly, SameSite=Lax, and Secure in production. The token itself SHALL NOT be stored.

#### Scenario: Successful sign-in
- **WHEN** a registered user submits the correct email and password
- **THEN** a session row with the hashed token and an expiry is stored
- **AND** the response sets a session cookie marked HttpOnly and SameSite=Lax
- **AND** the user is redirected to the dashboard

#### Scenario: Generic failure
- **WHEN** a visitor submits a wrong password or an unknown email
- **THEN** the error is `Invalid email or password` in both cases
- **AND** no session is created and no cookie is set

### Requirement: Session validation and sign-out
The system SHALL accept a session only when its hashed token exists and its expiry is in the future. Sign-out SHALL delete the session document and clear the cookie. Expired sessions SHALL also be removed by a MongoDB TTL index on the expiry time.

#### Scenario: Expired or revoked session
- **WHEN** a request carries a token whose session has expired or was deleted
- **THEN** the session is rejected

#### Scenario: Sign-out
- **WHEN** a signed-in user signs out
- **THEN** the session row is deleted and the cookie is cleared
- **AND** the former token no longer validates

### Requirement: Per-app route protection
Each of the six apps SHALL expose `/login`, `/register`, and a protected `/dashboard` through the shared package `@invoice-builder/nextjs-auth`. The protected page SHALL redirect to `/login` unless the request carries a valid session, and SHALL render for a valid session. In this release a valid session is the only authorization rule.

#### Scenario: Unauthenticated access
- **WHEN** a request without a valid session opens `/dashboard` in any app
- **THEN** it is redirected to `/login`

#### Scenario: Authenticated access
- **WHEN** a request with a valid session opens `/dashboard` in any app
- **THEN** the page renders with a sign-out control

### Requirement: Configuration without committed secrets
The system SHALL read `MONGODB_URI`, `MONGODB_DB`, `AUTH_EMAIL_ENCRYPTION_KEY` (base64, 32 bytes), and `AUTH_EMAIL_HMAC_KEY` (base64, at least 32 bytes) from the environment, document them in `.env.example`, and fail with an error naming the variable when one is missing or malformed.

#### Scenario: Missing key
- **WHEN** a required variable is missing or has the wrong length
- **THEN** loading the configuration throws an error that names the variable
