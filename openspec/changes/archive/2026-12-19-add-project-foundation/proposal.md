## Why

Invoice Builder has no code yet. Issue #1 asks to scaffold and set up the project so later issues can add invoicing behaviour to six audience-specific apps without first deciding repository layout, tooling, quality gates, or architecture rules.

## What Changes

- Add a pnpm workspace and Turborepo monorepo with root `dev`, `start`, `build`, `lint`, `typecheck`, `test`, `arch`, `test:e2e`, and `check` commands.
- Add six Next.js apps under `apps/`, one per audience, each serving its own accessible entry page on a fixed port.
- Add one shared runtime package, `@invoice-builder/nextjs-app-shell`, with the app catalog and an accessible app switcher.
- Add a 100% unit-test coverage gate on every workspace that has source.
- Add ArchUnitTS architecture tests that enforce the boundaries in `AGENTS.md`.
- Add a Playwright end-to-end check that boots all six apps and runs axe accessibility scans.
- Add README and design notes that record decisions and list what is out of scope.

## Capabilities

### New Capabilities

- `project-foundation`: repository layout, six app entry points, shared app navigation, root commands, quality gates, and architecture boundary rules.

### Modified Capabilities

None.

## Impact

- New top-level directories: `apps/`, `packages/`, `tooling/`, `e2e/`.
- No runtime integrations. MongoDB, QStash, Go, authentication, authorization, invoices, and migrations are out of scope and are follow-up issues.
