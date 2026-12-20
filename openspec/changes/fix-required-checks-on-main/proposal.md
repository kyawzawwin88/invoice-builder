## Why

Issue #89 (https://github.com/kyawzawwin88/invoice-builder/issues/89): required checks fail on `main`. Unit tests in `nextjs-customer-records` and `nextjs-statement` cannot load `@liqui-design/glass` CSS, so no coverage summary is produced. The E2E "accessible login page" test fails in all six apps on the axe `region` rule. The `nextjs-customer` coverage gate is flaky because one import retry branch depends on a race.

## What Changes

- `nextjs-customer-records` and `nextjs-statement` vitest configs inline `@liqui-design/glass`, as `nextjs-customer` and `nextjs-app-shell` already do.
- The app shell nav is an `aside` landmark labelled "Invoice Builder", so the brand is inside a landmark. The axe `region` rule stays enabled.
- A deterministic test covers the import retry when another request took the slots first.
- ArchUnitTS violations were re-measured on the current base: none remain after PR #93, so no architecture change is needed.

## Capabilities

### New Capabilities

- `required-checks`: required checks pass deterministically on `main`.

### Modified Capabilities

None.

## Impact

- `packages/nextjs/customer-records`, `packages/nextjs/statement`: vitest config only.
- `packages/nextjs/app-shell`: `app-shell.tsx` markup and its test.
- `packages/nextjs/customer`: one new test.
- No threshold, rule, or network payload changes.
