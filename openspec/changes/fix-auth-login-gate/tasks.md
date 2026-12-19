## 1. Shared package

- [x] 1.1 Add the shared route gate to `packages/nextjs/auth` with full server-side session validation and `/login`, `/register`, static-asset exemptions
- [x] 1.2 Export shared login and register page components with signed-in redirect to the app home
- [x] 1.3 Unit tests at 100% coverage, including gate exemptions and redirects

## 2. Apps

- [x] 2.1 Wire the gate into all six apps so `/` and every non-auth route require a session
- [x] 2.2 Replace app login and register page logic with the shared pages

## 3. Checks

- [ ] 3.1 `pnpm check` passes (lint, typecheck, test with coverage, arch, build)
- [ ] 3.2 Verify single sign-on: register in one app, sign in and carry the session to another app
- [ ] 3.3 `openspec validate fix-auth-login-gate --strict` passes
