## ADDED Requirements

### Requirement: Shared domain and route code across apps

The system SHALL implement customer and invoice domain logic, server actions, and UI, and the route page bodies that are the same for every app, once in shared Next.js packages under `packages/nextjs/`. Each app SHALL use that shared code through thin wrappers that supply its app id and any audience-specific composition. Shared packages MUST NOT import apps and MUST NOT contain app-specific branches.

#### Scenario: No duplicated domain implementation in apps

- **WHEN** the customer or invoice domain implementation is inspected
- **THEN** its validation, list, status, service, store, action, and view logic exists in a shared package and not as a copy in each of the six apps

#### Scenario: App keeps its own data scope

- **WHEN** a signed-in user creates, lists, views, edits, or archives customers or invoices in one app
- **THEN** the shared code reads and writes only records scoped to that app id and that user, exactly as before the refactor

#### Scenario: Audience-specific extension stays in the app

- **WHEN** an app needs audience-specific UI or server logic
- **THEN** the app extends the shared code through composition, props, configuration, or a wrapper module in that app, and the shared package has no branch on app identity

#### Scenario: Behaviour is unchanged

- **WHEN** a user opens the dashboard, customers, invoices, login, or register routes in any app
- **THEN** the routes, forms, validation messages, and results match the behaviour before the refactor
