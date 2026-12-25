## ADDED Requirements

### Requirement: No vulnerable minimatch version is installed
The lockfile SHALL NOT resolve any `minimatch` version in the range `>= 7.0.0, < 11.0.1`, which CVE-2026-118764 affects. The fix MUST NOT dismiss or ignore the alert, and MUST NOT remove the architecture checks that depend on `minimatch`.

#### Scenario: Lockfile resolution
- **WHEN** the resolved `minimatch` versions are read from `pnpm-lock.yaml`
- **THEN** none of them is in the vulnerable range

#### Scenario: Vulnerable version returns
- **WHEN** a lockfile resolves `minimatch@10.2.6`
- **THEN** the regression test reports that version as vulnerable

#### Scenario: Frozen install
- **WHEN** `pnpm install --frozen-lockfile` runs on a clean checkout
- **THEN** it succeeds without changing the lockfile

### Requirement: Architecture checks keep working
The architecture suite SHALL give the same results with the overridden `minimatch` version as before the change.

#### Scenario: Repository rules
- **WHEN** `pnpm arch` runs
- **THEN** every rule passes for the repository, every violating fixture is still detected, and coverage is 100%
