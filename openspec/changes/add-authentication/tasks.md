## 1. Shared package

- [x] 1.1 Create `packages/nextjs/auth` with config, crypto, password, validation, store, service, runtime, and Next.js glue
- [x] 1.2 Add generic `LoginForm` and `RegisterForm` client components
- [x] 1.3 Unit tests at 100% coverage using `mongodb-memory-server`

## 2. Apps

- [x] 2.1 Add `identity` domain (`auth.ts`, `actions.ts`) to all six apps
- [x] 2.2 Add `/login`, `/register`, and guarded `/dashboard` with sign-out to all six apps
- [x] 2.3 Add per-app tests at 100% coverage

## 3. Docs and checks

- [x] 3.1 Add `.env.example` and README notes
- [x] 3.2 `pnpm check` passes (lint, typecheck, test with coverage, arch, build)
- [x] 3.3 `openspec validate add-authentication --strict` passes
