## Why

Issue #280 (https://github.com/kyawzawwin88/invoice-builder/issues/280): Dependabot alert 1 reports CVE-2026-118764 (GHSA-g3hv-75wg-m249), a denial of service in `minimatch` versions `>= 7.0.0, < 11.0.1`. On `dev` at `8e93020`, `pnpm-lock.yaml` resolves `minimatch@10.2.6` for `archunit@2.5.5`, the only dependent of that version.

The `minimatch` range that `archunit` declares, `^10.0.1`, contains no patched release. The latest `archunit` (2.6.0) declares the same range, so upgrading `archunit` does not fix the alert.

## What Changes

- Override the `minimatch` dependency of `archunit` with `~6.2.3`, a release line below the vulnerable range, and update the lockfile. `minimatch` 11 removed `makeRe`, which `archunit` calls to compile every glob, so no patched 11.x release works with it.
- Add a regression test that fails when the lockfile resolves a `minimatch` version that the advisory lists as vulnerable.

## Capabilities

### New Capabilities

- `dependency-security`: the lockfile contains no `minimatch` version affected by CVE-2026-118764.

### Modified Capabilities

None.

## Impact

- `pnpm-workspace.yaml`, `pnpm-lock.yaml`, and `tooling/architecture`. No app or shared package source changes.
- `archunit` runs with an older major version of `minimatch` than it declares. The architecture suite, including its violating fixtures, verifies that the rules still detect violations.
- `6.2.3` is also outside CVE-2026-140006 (`>= 7.4.0, <= 11.0.7`), which issue #281 tracks, and at or above the `6.2.2` floor of the earlier `minimatch` advisories.
- `minimatch@3.1.5`, used by ESLint packages, is outside the vulnerable range and does not change.
