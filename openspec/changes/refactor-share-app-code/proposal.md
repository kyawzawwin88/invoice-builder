## Why

Issue #44 asks that UI and server code be shared across the six Invoice Builder apps wherever possible, and that shared code be extended inside an app only when that app needs audience-specific UI or server logic. Today each app holds its own copy of the `customer` and `invoice` domains and of most route pages. The domain files are byte-identical apart from `APP_ID`, so every change must be repeated six times and the copies can drift. The repository instructions already require shared UI and server code to live in `packages/`.

## What Changes

- Move the `customer` and `invoice` domain code (validation, list logic, status, services, stores, server actions, views, editor, and their tests) from each app into shared Next.js packages under `packages/nextjs/`.
- Parameterise the shared code by app identity (for example an app id passed to a factory or runtime), so each app keeps owning and scoping its own customer and invoice data.
- Move duplicated route page bodies (dashboard, customers, invoices, login, register, home) into shared page components or factories; each app's `src/app/**` route file becomes a thin wrapper that supplies its app id and any audience-specific composition.
- Keep audience-specific code (for example `recurring-invoicing`, `manual-invoicing`, `milestone-billing`, `timesheet-invoicing`, progress billing, `multi-currency-billing` entries) in its app and compose it with the shared code through props, configuration, or wrapper modules. No app-specific branches go into shared packages.
- Move or rewrite the duplicated unit tests with the shared code, so the shared packages and each app keep 100% unit test coverage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-foundation`: adds a requirement that customer and invoice domain code and duplicated route UI are shared through packages and extended per app.

## Impact

- New shared package code under `packages/nextjs/` and thinner `apps/*/src/app` and `apps/*/src/domains` in all six apps.
- No user-visible behaviour change: routes, forms, validation messages, data scoping, and styles stay the same.
- No data migration. Stored documents keep their current shape and app scoping.
- No new runtime dependencies are expected.
- Out of scope: new features, left navbar (#42), workspace scoping (#12), duplicate warning (#11), Go workers, QStash events.
