## Context

`packages/nextjs/auth/src/config.ts` reads `AUTH_EMAIL_ENCRYPTION_KEY` and the other auth variables from `process.env`. Next.js loads `.env*` files only from the app directory (`apps/<app>/`). The repository documents the variables in the root `.env.example`, and developers create the root `.env`, which no app reads.

## Decisions

1. **Load the root env files from a shared place.** Use the env loader that Next.js already ships (`@next/env` `loadEnvConfig`) against the repository root, called once from each app's `next.config.ts` through a shared helper, rather than duplicating `.env` files per app or adding a new dependency such as `dotenv`. The worker may pick the exact shared location (for example a small helper in an existing shared Next.js package) if it fits the architecture rules.
2. **Precedence.** Existing process environment variables win; app-level `.env*` files keep working. Root files only fill in missing values.
3. **Secrets stay out of git.** `.env*` stays ignored except `.env.example`.

## Risks

- Turborepo task hashing: if the root env affects build output, list the variables or files where needed so caches stay correct. No `NEXT_PUBLIC_*` values are introduced.
