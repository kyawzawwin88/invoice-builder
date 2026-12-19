## Context

The six apps under `apps/` repeat the same `customer`, `invoice`, and `identity` domain modules and nearly identical route pages. `diff -r` between two apps shows the domain files differ only in `runtime.ts` (`APP_ID`) and in the one audience-specific domain each app owns. `packages/nextjs/auth` and `packages/nextjs/app-shell` already show the shared-package pattern.

## Goals / Non-Goals

Goals: one implementation of customer and invoice domain logic and UI; thin app wrappers; unchanged behaviour; architecture boundaries and 100% coverage preserved.

Non-goals: new features, data model changes, changing app ownership of invoice data, cross-app imports.

## Decisions

- Shared code lives in Next.js-foundation packages under `packages/nextjs/` (for example `customer` and `invoice` packages, or one package per domain). The worker picks package names that follow the existing `packages/nextjs/*` conventions.
- App identity is injected, not hard-coded: shared services, stores, and actions take the app id (and any app-specific composition) from the app through a factory or runtime configuration. Each app's reads and writes stay scoped to its own app id and owner.
- Server actions keep a `"use server"` module in each app (or a shared module that is bound per app) so Next.js action boundaries keep working.
- Shared packages must not import apps, must not contain app-specific branches, and the invoice package must not import across foundations. Customer and invoice packages keep the existing rule that a domain does not import another domain; pages compose them.
- Audience-specific entries stay in their apps and extend shared UI through props or composition.

## Risks / Trade-offs

- Large mechanical move across six apps: mitigated by keeping behaviour identical and moving tests with the code.
- Next.js server action and client component boundaries: mitigated by keeping `"use server"` / `"use client"` directives at the correct module boundaries and building every app.
