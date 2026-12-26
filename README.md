# Invoice Builder

Invoice Builder helps freelancers, small businesses, and similar firms manage customers and invoicing.

Turborepo monorepo of six Next.js invoicing apps, one per audience. This repository is the project scaffold: each app boots and serves an accessible entry page, and the checks that protect the architecture are in place. Invoicing behaviour comes in follow-up issues.

> **Software built and maintained by AI agents with fractional human involvement.**

## Setup

Requirements: Node.js 24 or newer and pnpm 12 (the version is pinned in `package.json` as `packageManager`).

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium   # once, for pnpm test:e2e
```

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts all six apps in development mode on their ports, plus the Go statement PDF worker on port 8081, the Go customer CSV worker on port 8082 and the Go invoice PDF worker on port 8083. The workers need Go installed and the `QSTASH_*`, `STATEMENT_PDF_WORKER_URL`, `CUSTOMER_CSV_WORKER_URL`, and `INVOICE_PDF_WORKER_URL` values from `.env.example` in the root `.env` or `.env.local` |
| `pnpm start` | Builds, then serves all six built apps with `next start` on ports 3001-3006. One app: `pnpm --filter @invoice-builder/<dir> start` (after `pnpm build`) |
| `pnpm build` | Builds every workspace |
| `pnpm lint` | ESLint 9 with `--max-warnings=0` |
| `pnpm typecheck` | `tsc --noEmit` in every workspace |
| `pnpm test` | Vitest unit tests with v8 coverage; fails below 100% lines, branches, functions, or statements |
| `pnpm arch` | ArchUnitTS architecture checks (also covers the rules' own failure cases) |
| `pnpm test:e2e` | Builds, starts all six apps, and checks each entry page with Playwright and axe. Videos go to `test-results/`, the HTML report to `playwright-report/` (both gitignored) |
| `pnpm check` | `lint`, `typecheck`, `test`, `arch`, then `build` |

## Apps

| App | Port | Primary use case |
| --- | --- | --- |
| `apps/freelancers` | 3001 | Recurring invoices and payment chasing |
| `apps/small-business` | 3002 | Manual invoicing and reconciliation |
| `apps/recruitment` | 3003 | Timesheet-based invoicing |
| `apps/b2b-services` | 3004 | Milestone-based billing |
| `apps/subcontractors` | 3005 | Progress billing and outstanding payments |
| `apps/cross-border` | 3006 | Multi-currency billing |

The app switcher links to `http://localhost:<port>` by default. Set `NEXT_PUBLIC_FREELANCERS_URL`, `NEXT_PUBLIC_SMALL_BUSINESS_URL`, `NEXT_PUBLIC_RECRUITMENT_URL`, `NEXT_PUBLIC_B2B_SERVICES_URL`, `NEXT_PUBLIC_SUBCONTRACTORS_URL`, or `NEXT_PUBLIC_CROSS_BORDER_URL` to point at deployed apps. These are read at build time.

## Structure

```
apps/<app>/                       Next.js app; src/app routes, src/domains/<workflow> business domain
packages/nextjs/app-shell/        @invoice-builder/nextjs-app-shell: app catalog and accessible app switcher
packages/go/<name>/               Go modules, listed below
tooling/architecture/             ArchUnitTS rules and tests (fixtures/ holds deliberately violating code)
tooling/e2e/                      Playwright boot and accessibility checks
openspec/                         Specs and change records
```

`packages/` is grouped by technical foundation: `packages/nextjs/` for Next.js libraries and `packages/go/` for Go. The Go packages are:

| Go package | Purpose |
| --- | --- |
| `packages/go/statement-pdf` | Worker that renders customer statement PDFs |
| `packages/go/customer-csv` | Worker for customer CSV jobs, which also parses Small Business payment record imports |
| `packages/go/invoice-pdf` | Renders one issued invoice as an A4 PDF, and the worker that serves PDF requests. Payment instructions are built from the issued values, and characters outside Windows-1252 are replaced |
| `packages/go/qstash` | QStash publishing and signature verification shared by the workers |

## Boundaries (enforced by `pnpm arch`)

- An app never imports another app's files.
- An app imports shared code by package name, never by relative path into `packages/`.
- `packages/nextjs` never imports `apps/` or `packages/go`.
- No import cycles.
- No workspace manifest depends on an app package.

Each app owns its invoices and data; shared packages carry only identity, settings, and navigation. Cross-app and cross-worker communication goes through QStash events. `packages/nextjs/queue` holds the shared Next.js publisher and signature-checked callback route.

## Authentication

`@invoice-builder/nextjs-auth` (`packages/nextjs/auth`) provides registration, sign-in, MongoDB-backed sessions, sign-out, and the route guard. Every app exposes `/login`, `/register`, and a guarded `/dashboard`. Copy `.env.example` to `.env` at the repository root and fill in the variables once; every app loads it (via `loadRootEnv` from `@invoice-builder/nextjs-auth/env` in its `next.config.ts`), and process env or an app-level `.env*` file takes precedence; the key values are generated with `openssl rand -base64 32`. Package tests start an in-memory MongoDB, pinned to mongod 7.0.48 through `config.mongodbMemoryServer` in each `package.json` (downloaded once and cached); offline, set `MONGOMS_VERSION` to a cached mongod version or `MONGOMS_SYSTEM_BINARY` to a local `mongod`. Decisions: `openspec/changes/add-authentication/design.md`.

Every app serves the shared `customer` domain (`packages/nextjs/customer`, composed by `packages/nextjs/workspace`, scoped by each app's id) with `/customers/new` and `/customers/[id]`, both guarded by the session; `/customers/[id]?edit=1` opens the edit drawer. Customers are stored per app in the MongoDB database `<MONGODB_DB>_<app id>`, collection `customers`, and belong to the user who created them. Decisions: `openspec/changes/add-customer-management/design.md`.

Each app also lists the user's customers at `/customers`, with search by name or email and sorting by name, outstanding amount, and last invoice (`?q=&sort=&dir=`). Decisions: `openspec/changes/add-customer-list/design.md`.

Each customer row opens `/customers/[id]`, which shows the saved details with an Edit link and the customer's invoices newest first, with status badges and total outstanding and overdue in the customer's default currency. Invoices are drafts without amounts today, so both totals are 0 until issuing exists. Spec: `openspec/changes/add-customer-detail/`.

## Payment reminders

Every app serves `POST /api/webhooks/reminder-run`, which emails the customer one reminder for each of that app's issued invoices whose reminder day is the current UTC day and which still has a balance. Create one QStash schedule per app pointing at it, hourly (`0 * * * *`): a later run of the same day sends what an earlier one did not reach, and never sends a reminder twice. Days that passed without a run are not sent later. Set `REMINDER_RUN_BASE_URL` (per app: `REMINDER_RUN_BASE_URL_<APP_ID>`) and the QStash signing keys from `.env.example`. Locally, set `NOTIFICATION_TRANSPORT=mailpit` so nothing is delivered. Decisions: `openspec/changes/send-invoice-payment-reminders/design.md`.

## Out of scope

These are follow-up issues and have no dependencies in this repository yet: QStash, the Go worker and PDF generation, roles and per-app authorization rules beyond a valid session, invoices and invoice data, and selected-invoice migrations. Montserrat is loaded once through `next/font/google` by the shared app shell; the system sans-serif stack is the fallback.

Design decisions are recorded in `openspec/changes/add-project-foundation/design.md`.
