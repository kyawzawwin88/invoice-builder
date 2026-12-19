## ADDED Requirements

### Requirement: Shared root environment file
Every app SHALL load the repository-root `.env` files in addition to its own, so the required auth variables set once at the repository root reach every app in `dev`, `build`, and `start`. Values already present in the process environment or in an app's own `.env*` files SHALL take precedence over the root files.

#### Scenario: Root env configures every app
- **WHEN** `AUTH_EMAIL_ENCRYPTION_KEY`, `AUTH_EMAIL_HMAC_KEY`, and `MONGODB_URI` are set only in the repository-root `.env`
- **THEN** each app starts and serves `/login` and `/register` without a missing-variable error

#### Scenario: Process environment wins
- **WHEN** a variable is set both in the process environment and in the root `.env`
- **THEN** the app uses the process environment value

#### Scenario: Still missing everywhere
- **WHEN** `AUTH_EMAIL_ENCRYPTION_KEY` is set in no env file and not in the process environment
- **THEN** loading the auth configuration throws an error that names `AUTH_EMAIL_ENCRYPTION_KEY`
