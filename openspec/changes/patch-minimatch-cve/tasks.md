## 1. Implementation

- [x] 1.1 Override the `minimatch` dependency of `archunit` with `~6.2.3`, and update the lockfile without unrelated upgrades.
- [x] 1.2 Add a regression test for the resolved `minimatch` versions, and show that it fails on the lockfile before the change.

## 2. Verification

- [x] 2.1 `pnpm install --frozen-lockfile` succeeds, and `pnpm why -r minimatch` lists no vulnerable version.
- [x] 2.2 Lint, typecheck, unit tests with 100% coverage, and architecture checks pass.
