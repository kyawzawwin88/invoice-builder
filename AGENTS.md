# Invoice Builder

Invoice Builder is a Turborepo monorepo for six invoicing apps. Each app is a separate entry point for one audience and its primary billing workflow.

| App audience | Primary use case |
| --- | --- |
| Freelancers | Recurring invoices and payment chasing |
| Small businesses | Manual invoicing and reconciliation |
| Recruitment agencies | Timesheet-based invoicing |
| B2B service agencies | Milestone-based billing |
| Subcontractors | Progress billing and outstanding payments |
| Cross-border businesses | Multi-currency billing |

## Before making changes

Before modifying files for an issue, create a dedicated Git worktree from the `main` branch and do the issue work in that worktree. If explicitly instructed to use a different base branch or checkout approach, follow that instruction.

## Repository structure and stack

- Organize the six Next.js apps under `apps/`. Structure each app around its business domains. Keep invoice rules and data access with the domain that owns them.
- Use Next.js and MongoDB as the primary stack. Use Go for long-running or CPU-intensive work such as PDF generation. Use Mailpit to simulate email delivery in local development so no real emails are sent.
- Organize reusable libraries under `packages/`, grouped by technical foundation, such as Next.js and Go. Share authentication, authorization, and global settings through packages.
- Put UI and server code that more than one app can use, such as components, layouts, hooks, server actions, route handlers, and services, in `packages/` instead of in an app. Before adding code to an app, check whether a shared package already provides it.
- When an app needs behaviour specific to its audience, extend the shared package code inside that app through composition, props, configuration, or wrapper modules. Do not copy shared code into an app, and do not add app-specific branches to a shared package.
- Make switching between apps easy through shared sign-in and app navigation. Apply the destination app's authorization checks when a user switches.

## UI design

Always use liquid glass. Every new or changed screen, component, and style follows the liquid glass system in `DESIGN.md`, including its materials, color, typography, spacing, app shell, invoice workspace, workflow emphasis, and accessibility rules.

- Use the default liqui components and theme with no customisation. Build from the shared components in `@invoice-builder/nextjs-app-shell`, such as `GlassButton`, `GlassInput`, `GlassSelect`, `GlassTabs`, and `ListTable`. If one is missing, copy the stock liqui component into its `src/liqui` folder, not into an app.
- Style layout with the default `--lq-*` tokens only. Do not override them or add tokens.
- Use the `liquid-glass-design-react` skill in `.agents/skills/` for liqui component and optics guidance. Where it differs from `DESIGN.md`, follow `DESIGN.md`.

## Architecture boundaries

- Apps must never import files from another app. An app or worker may import shared packages built for its own technical foundation.
- A shared package may import other shared packages built for the same technical foundation. Shared packages must never import apps or packages from a different foundation.
- Route all communication across app and worker boundaries through QStash using events. This includes PDF generation requests from Next.js to Go.
- Each app owns its invoices and scopes invoice reads and writes to its own data. Shared identity, global settings, and app switching leave invoice ownership with the originating app.

## Selected invoice migrations

- Transfer only explicitly selected invoices. Authorize the selection in the source app and the import in the destination app.
- Send the transfer through QStash. The source app reads its own invoices, and the destination app validates and writes the imported data into its own storage.
- Keep imports idempotent so retries cannot create duplicate invoices. Make partial failures observable and verify the destination records before marking the transfer complete.
- Define how to recover or roll back before running a transfer. Preserve source records unless a separate, explicitly authorized step removes them.

## Required checks

- Pass linting.
- Achieve 100% unit test coverage.
- Pass ArchUnitTS architecture checks.
- Pass the Trivy and Bearer scans in `.github/workflows/security.yml`.
- Keep every function to 60 lines of code or fewer.
- Keep every file to 300 lines or fewer.
