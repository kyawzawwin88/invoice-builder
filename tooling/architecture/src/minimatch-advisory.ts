/**
 * CVE-2026-118764 (GHSA-g3hv-75wg-m249) affects minimatch >= 7.0.0, < 11.0.1.
 * archunit declares a range with no patched release, so pnpm-workspace.yaml overrides it with 6.2.x.
 */

/** Package keys of a pnpm lockfile, such as `  minimatch@10.2.6:`. Scoped look-alikes do not match. */
const PACKAGE_KEY = /^ {2}'?minimatch@([^:('\s]+)/gm;

export function resolvedMinimatchVersions(lockfile: string): string[] {
  return [...new Set([...lockfile.matchAll(PACKAGE_KEY)].map((match) => match[1]))];
}

/** A prerelease of 11.0.1 sorts below 11.0.1, so it is in the range. */
export function isVulnerableMinimatch(version: string): boolean {
  const [release, prerelease] = version.split("-", 2);
  const [major, minor, patch] = release.split(".").map(Number);
  if (major < 7 || major > 11) return false;
  if (major < 11) return true;
  return minor === 0 && (patch === 0 || (patch === 1 && prerelease !== undefined));
}

export function vulnerableMinimatchVersions(lockfile: string): string[] {
  return resolvedMinimatchVersions(lockfile).filter(isVulnerableMinimatch);
}
