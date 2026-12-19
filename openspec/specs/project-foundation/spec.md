# project-foundation Specification

## Purpose

Define the Invoice Builder monorepo foundation: six audience-specific Next.js app entry points, a shared app shell and navigation catalog, root commands, quality gates (lint, 100% unit coverage, ArchUnitTS architecture rules), and the runtime integrations deliberately left out of the scaffold.

## Requirements

### Requirement: Six audience app entry points
The repository SHALL contain six separate Next.js apps under `apps/`, one each for freelancers, small businesses, recruitment agencies, B2B service agencies, subcontractors, and cross-border businesses, each served on its own fixed port.

#### Scenario: Each app boots on its port
- **WHEN** an app is started
- **THEN** it serves HTTP 200 for `/` on its fixed port (3001 freelancers, 3002 small-business, 3003 recruitment, 3004 b2b-services, 3005 subcontractors, 3006 cross-border)

#### Scenario: Apps are independent
- **WHEN** one app is built
- **THEN** it does not require any other app's source

### Requirement: Accessible entry page per app
Each app SHALL render an entry page with a document title, exactly one `h1` containing the app name, a short description of its primary use case, and the shared app shell. The page SHALL have no axe accessibility violations.

#### Scenario: Entry page content
- **WHEN** a user opens an app's `/`
- **THEN** the page has one `h1` with that app's name and text describing its primary use case

#### Scenario: Accessibility scan
- **WHEN** axe runs against each app's entry page
- **THEN** it reports zero violations

### Requirement: Shared app navigation catalog
A shared package `@invoice-builder/nextjs-app-shell` SHALL provide the catalog of all six apps and an app switcher rendered at the same position in every app. The switcher SHALL be a `nav` landmark with an accessible name, link to every app, and mark the current app with `aria-current="page"`. Each link target SHALL default to `http://localhost:<port>` and SHALL be overridable by `NEXT_PUBLIC_<APP>_URL`.

#### Scenario: Active app is marked
- **WHEN** an app renders the shell with its own id
- **THEN** exactly one switcher link has `aria-current="page"` and it is that app's link

#### Scenario: Base URL override
- **WHEN** `NEXT_PUBLIC_FREELANCERS_URL` is set
- **THEN** the freelancers link uses that URL instead of `http://localhost:3001`

### Requirement: Root commands
The repository SHALL provide root commands `dev`, `start`, `build`, `lint`, `typecheck`, `test`, `arch`, `test:e2e`, and `check`, and SHALL install reproducibly with `pnpm install --frozen-lockfile`.

#### Scenario: Check passes on a clean checkout
- **WHEN** `pnpm install --frozen-lockfile` then `pnpm check` run on a clean checkout
- **THEN** both exit 0

#### Scenario: Lint warnings fail the build
- **WHEN** lint reports any warning
- **THEN** `pnpm lint` exits non-zero

### Requirement: 100% coverage gate
Every workspace with source SHALL run unit tests with coverage and fail when lines, branches, functions, or statements are below 100%.

#### Scenario: Uncovered code fails
- **WHEN** a workspace contains uncovered source
- **THEN** `pnpm test` exits non-zero

### Requirement: Architecture boundary rules
ArchUnitTS tests SHALL fail non-zero when: an app imports another app's files; `packages/nextjs` imports `apps/` or `packages/go`; an import cycle exists; or an app imports shared code by relative path into `packages/` instead of a package name.

#### Scenario: Cross-app import detected
- **WHEN** a fixture file under one app imports a file from another app
- **THEN** the cross-app rule reports a violation

#### Scenario: Clean repository
- **WHEN** `pnpm arch` runs on the repository
- **THEN** it exits 0

### Requirement: Out-of-scope runtime integrations
The scaffold SHALL NOT include MongoDB, QStash, Go workers, authentication, authorization, invoice data, or invoice migrations, and SHALL document them as follow-up work.

#### Scenario: No integration dependencies
- **WHEN** dependencies of all workspaces are listed
- **THEN** none of `mongodb`, `@upstash/qstash`, or an authentication library is present
