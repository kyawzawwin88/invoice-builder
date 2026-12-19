## 1. Load root environment

- [x] 1.1 Add a shared helper that loads the repository-root `.env*` files with Next.js' env loader without overriding existing values
- [x] 1.2 Call it from all six apps' `next.config.ts`
- [x] 1.3 Add tests: a value only in the root `.env` reaches `process.env`; an existing process value is not overridden; a missing key still raises the error naming `AUTH_EMAIL_ENCRYPTION_KEY`

## 2. Docs and checks

- [x] 2.1 Update README setup to use the root `.env`
- [x] 2.2 Run `pnpm check` and the e2e auth flow with only a root `.env`
