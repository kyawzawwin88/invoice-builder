## 1. Shared packages

- [x] 1.1 Create shared Next.js package(s) for the customer and invoice domains, following existing `packages/nextjs/*` conventions
- [x] 1.2 Move customer domain code and tests into the shared package, parameterised by app id
- [x] 1.3 Move invoice domain code and tests into the shared package, parameterised by app id
- [x] 1.4 Move duplicated route page bodies into shared page components or factories

## 2. Apps

- [x] 2.1 Replace each app's duplicated domain modules with thin wrappers that inject its app id
- [x] 2.2 Replace each app's duplicated route pages with thin wrappers; keep audience-specific entries in the app and compose them with shared UI
- [x] 2.3 Remove dead duplicated files

## 3. Checks

- [x] 3.1 Lint passes for every workspace
- [x] 3.2 Unit tests pass with 100% coverage for every app and shared package
- [x] 3.3 ArchUnitTS architecture checks pass
- [x] 3.4 Every app builds and existing routes behave as before
