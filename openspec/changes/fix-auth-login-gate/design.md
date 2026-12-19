## Context

`@invoice-builder/nextjs-auth` already provides registration, sign-in, database sessions, the `ib_session` cookie (same name in every app), `LoginForm`/`RegisterForm`, and `requireSession`. Apps call `requireSession` only on `/dashboard`.

## Decisions

- **Gate placement (chosen).** `createAuthProxy` in `@invoice-builder/nextjs-auth/proxy`, wired as each app's Next.js 16 `src/proxy.ts` (the Node-runtime successor to `middleware`). A proxy runs before every matched route, including client-side navigations and route handlers, so no page can render signed-out; a root layout cannot do this because layouts are not re-rendered on navigation and `/login` shares the root layout. The proxy does a full server-side check: it reads `ib_session` and calls `AuthService.validateSession` (database session lookup, expiry included). With no cookie it redirects without touching the database. `/login` and `/register` are exempt (signed-in users are redirected to `/dashboard` from them), `/_next/` and file-like paths are exempt in the gate and excluded in each app's `matcher`. A stale cookie on `/login` just renders the form, so there is no redirect loop. `requireSession` stays as defence in depth on `/dashboard`.
- **Gate placement (considered).** Enforce the session at the shared layer so no app route can render signed-out. Preferred option: a shared guard used by each app's root layout or a Next.js `middleware`/`proxy` from the package, with `/login`, `/register`, and static assets exempt. The implementer picks the option that keeps full session validation server-side (a cookie-presence check alone is not sufficient for authorization) and record the choice here.
- **Shared pages (done).** `LoginPage`/`RegisterPage` in `@invoice-builder/nextjs-auth/pages` render the app shell plus the form wired to the package's own `use server` actions; app routes pass `appId`. Export page-level components (or page factories) for login and register from the package; app route files only re-export or pass app metadata.
- **Single sign-on.** All apps use the same `MONGODB_URI`/`MONGODB_DB` (root `.env`, see `fix-app-env-loading`) and the same cookie name; cookies on `localhost` are shared across ports. Each app still validates the session itself.

## Risks

- Redirect loops if `/login` or `/register` are gated; tests must cover the exemptions.

## Open conflict with the maintainer architecture check

Next.js only loads `proxy.ts` from `src/proxy.ts` in an app that uses `src/`. The maintainer rule `keeps app source under src/app or src/domains` (`validations/project-foundation/architecture/src/rules.ts`, regex `^apps/[^/]+/src/(app|domains)/`) rejects that file in all six apps. The rule needs to allow `src/proxy.ts` (for example `^apps/[^/]+/src/(app/|domains/|proxy\.ts$)`).
