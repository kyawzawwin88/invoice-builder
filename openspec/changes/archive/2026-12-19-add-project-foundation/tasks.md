## 1. Workspace and tooling

- [x] 1.1 Root `package.json` (pinned `packageManager`, `engines.node >=24`), `pnpm-workspace.yaml`, `turbo.json`, `.gitignore`, `tsconfig.base.json`, `eslint.config.mjs`
- [x] 1.2 Root scripts `dev`, `build`, `lint`, `typecheck`, `test`, `arch`, `test:e2e`, `check`

## 2. Shared package

- [x] 2.1 `@invoice-builder/nextjs-app-shell`: app catalog with env-overridable base URLs
- [x] 2.2 Accessible `AppShell` app switcher using DESIGN.md tokens
- [x] 2.3 Unit tests at 100% coverage

## 3. Apps

- [x] 3.1 Six Next.js apps with fixed ports, layout, and entry page (h1, use case, shell)
- [x] 3.2 Unit tests at 100% coverage for each app

## 4. Architecture and end-to-end checks

- [x] 4.1 ArchUnitTS rules and a negative fixture test
- [x] 4.2 Playwright e2e for all six apps with axe and video

## 5. Documentation and verification

- [x] 5.1 README with setup, commands, port table, structure, boundaries, out-of-scope
- [x] 5.2 Run install, lint, typecheck, test, arch, build, e2e; all exit 0
- [x] 5.3 `openspec validate add-project-foundation --strict`
