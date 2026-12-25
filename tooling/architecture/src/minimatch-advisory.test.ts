import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isVulnerableMinimatch, resolvedMinimatchVersions, vulnerableMinimatchVersions } from "./minimatch-advisory";

const lockfile = readFileSync(resolve(import.meta.dirname, "../../../pnpm-lock.yaml"), "utf8");

describe("CVE-2026-118764 (minimatch)", () => {
  it("resolves no vulnerable version in pnpm-lock.yaml", () => {
    expect(resolvedMinimatchVersions(lockfile)).not.toEqual([]);
    expect(vulnerableMinimatchVersions(lockfile)).toEqual([]);
  });

  it("reports minimatch@10.2.6 when a lockfile resolves it", () => {
    const vulnerable = "packages:\n\n  minimatch@10.2.6:\n    resolution: {}\n\n  minimatch@11.0.17:\n";
    expect(vulnerableMinimatchVersions(vulnerable)).toEqual(["10.2.6"]);
  });

  it("reads quoted and peer-suffixed keys once, and ignores other packages", () => {
    const keys = [
      "  'minimatch@9.0.0':",
      "  minimatch@9.0.0(supports-color@8.1.1):",
      "  '@types/minimatch@10.0.0':",
      "  nano-minimatch@10.0.0:",
      "      minimatch: 10.2.6",
    ].join("\n");
    expect(resolvedMinimatchVersions(keys)).toEqual(["9.0.0"]);
  });

  it.each([
    ["3.1.5", false],
    ["6.99.99", false],
    ["7.0.0", true],
    ["10.2.6", true],
    ["11.0.0", true],
    ["11.0.1-beta.1", true],
    ["11.0.1", false],
    ["11.0.17", false],
    ["11.1.0", false],
    ["12.0.0", false],
  ])("treats %s as vulnerable: %s", (version, expected) => {
    expect(isVulnerableMinimatch(version)).toBe(expected);
  });
});
