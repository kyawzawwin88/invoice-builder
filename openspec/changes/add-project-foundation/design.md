## Context

`AGENTS.md` defines a Turborepo monorepo of six Next.js apps with shared packages grouped by technical foundation, plus strict boundaries (no cross-app imports, shared packages never import apps or other foundations). `DESIGN.md` defines the visual system and says the app switcher must sit in the same place in all six apps with the active app exposed to screen readers. This change delivers the smallest runnable skeleton that makes those rules checkable.

## Goals / Non-Goals

**Goals:**
- A reproducible install and root commands for develop, build, lint, typecheck, test with coverage, architecture check, and end-to-end boot check.
- Six apps that each boot and serve an accessible entry page.
- Deterministic, automated enforcement of the repository boundaries.

**Non-Goals:**
- MongoDB, QStash, Go worker or PDF generation, authentication, authorization, invoices, invoice data, and invoice migrations. Each is a follow-up issue. `packages/go/` is reserved in documentation only and is not created.

## Decisions

1. **pnpm workspaces + Turborepo.** `packageManager` is pinned in the root `package.json`, `engines.node` is `>=24`, and `pnpm-lock.yaml` is committed. The reproducible install is `pnpm install --frozen-lockfile`. The test environment uses jsdom 29.1.x, the newest jsdom whose `engines` accept every Node 24 release (jsdom 30+ requires Node 24.15 or newer).
2. **Six apps, fixed ports.** Each app is a Next.js App Router, TypeScript app named `@invoice-builder/<dir>`:

   | Directory | Port | Primary use case |
   | --- | --- | --- |
   | `apps/freelancers` | 3001 | Recurring invoices and payment chasing |
   | `apps/small-business` | 3002 | Manual invoicing and reconciliation |
   | `apps/recruitment` | 3003 | Timesheet-based invoicing |
   | `apps/b2b-services` | 3004 | Milestone-based billing |
   | `apps/subcontractors` | 3005 | Progress billing and outstanding payments |
   | `apps/cross-border` | 3006 | Multi-currency billing |

   Each app has `src/app/layout.tsx`, `src/app/page.tsx`, and one domain folder `src/domains/<workflow>/` (for example `recurring-invoicing`) holding `entry.tsx`, which exports the app's catalog entry and the entry-page content (`h1` and use case). The page and layout compose it. No other domain code and no invoice data.
3. **One shared runtime package.** `packages/nextjs/app-shell` (`@invoice-builder/nextjs-app-shell`) holds the app catalog (id, name, primary use case, port, base URL from `NEXT_PUBLIC_<APP>_URL`, defaulting to `http://localhost:<port>`) and an accessible `AppShell` app switcher. The catalog `name` is the audience label (for example "Small businesses"); there is no separate audience field. The switcher is a `nav` landmark with an accessible name, the active app carries `aria-current="page"`, and it is rendered at the same position in every app. It is styled with DESIGN.md tokens exposed as CSS variables. The package ships TypeScript source and is consumed through `transpilePackages`.
4. **Tooling configuration.** The base `tsconfig` and ESLint flat config live at the repo root as `tsconfig.base.json` and `eslint.config.mjs`, with a minimal per-workspace `tsconfig.json`. A separate config package was rejected as unnecessary indirection for one shared config.
5. **Lint and types.** ESLint 9 flat config with `eslint-config-next` and `typescript-eslint`, run with `--max-warnings=0`. `tsc --noEmit` runs as `typecheck`. TypeScript is pinned to 5.x because `typescript-eslint` and `eslint-config-next` do not yet support 7.
6. **Unit tests.** Vitest, Testing Library, jsdom, and v8 coverage with 100% thresholds for lines, branches, functions, and statements in every workspace that has source. Only these are excluded from coverage: config files (`*.config.*`, not source behaviour) and Next generated files (`next-env.d.ts`, `.next/`). Pure type declaration files are excluded because they contain no executable code.
7. **Architecture checks.** ArchUnitTS (npm `archunit`) tests live in the `tooling/architecture` workspace and run with `pnpm arch`. Rules: no app imports another app (one rule per app); `packages/nextjs` never imports `apps/` or `packages/go`; no cycles; apps reach shared code through package names, not relative paths into `packages/`. A negative test runs the same rule builders against a violating fixture under `tooling/architecture/fixtures` (outside any app or package) and asserts the violation is reported, so the rules are proven able to fail.
8. **End-to-end boot check.** `pnpm test:e2e` uses `@playwright/test`. Its `webServer` config starts all six built apps with `next start` on their fixed ports. Per app it asserts HTTP 200, page title, one `h1` with the app name, a `nav` landmark whose `aria-current="page"` item matches the app, and zero `@axe-core/playwright` violations. Video is `on`; reports and videos go to the gitignored `playwright-report/` and `test-results/`. This is the in-repo deterministic stand-in for a behaviour script.
9. **Root scripts.** `dev`, `start`, `build`, `lint`, `typecheck`, `test` run through Turbo per workspace. `arch` and `test:e2e` run from their workspaces. `check` runs lint, typecheck, test, arch, and build.

## Risks / Trade-offs

- Six `next start` servers make e2e heavier than one app; accepted because boot of each app is the acceptance criterion.
- Coverage at 100% constrains future code; accepted because `AGENTS.md` requires it.
- Using `transpilePackages` for a source-only shared package avoids a build step but couples app builds to package source; revisit if a package needs publishing.

## Follow-ups (out of scope)

- MongoDB data access owned per app domain.
- QStash event plumbing between apps and workers.
- Go worker under `packages/go/` or a workers directory, for PDF generation.
- Shared sign-in, authentication, authorization, and per-app authorization on app switch.
- Invoice domain code and selected-invoice migrations.
