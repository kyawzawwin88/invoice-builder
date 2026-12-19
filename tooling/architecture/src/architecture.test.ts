import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  crossAppImports,
  cycles,
  domainImports,
  listApps,
  manifestDependencies,
  nextjsPackageImports,
  relativeImportsIntoPackages,
  type Workspace,
} from "./rules";

const repoRoot = resolve(import.meta.dirname, "../../..");
const repo: Workspace = { root: repoRoot, tsConfig: join(repoRoot, "tsconfig.architecture.json") };
const fixtureRoot = resolve(import.meta.dirname, "../fixtures/violating");
const fixture: Workspace = { root: fixtureRoot, tsConfig: join(fixtureRoot, "tsconfig.json") };

describe("repository architecture", () => {
  it("contains the six audience apps", () => {
    expect(listApps(repo.root)).toEqual([
      "b2b-services",
      "cross-border",
      "freelancers",
      "recruitment",
      "small-business",
      "subcontractors",
    ]);
  });

  it("keeps apps from importing other apps", async () => {
    expect(await crossAppImports(repo)).toEqual([]);
  });

  it("keeps packages/nextjs from importing apps or packages/go", async () => {
    expect(await nextjsPackageImports(repo)).toEqual([]);
  });

  it("has no import cycles", async () => {
    expect(await cycles(repo)).toEqual([]);
  });

  it("imports shared code by package name, not relative path", async () => {
    expect(await relativeImportsIntoPackages(repo)).toEqual([]);
  });

  it("keeps domains independent of each other", async () => {
    expect(await domainImports(repo)).toEqual([]);
  });

  it("declares no workspace dependency on an app package", () => {
    expect(manifestDependencies(repo)).toEqual([]);
  });

  it("groups packages by technical foundation, and keeps TypeScript out of packages/go", () => {
    expect(readdirSync(join(repo.root, "packages"))).toEqual(["go", "nextjs"]);
    const goSources = readdirSync(join(repo.root, "packages/go"), { recursive: true, encoding: "utf8" }).filter(
      (file) => /\.(ts|tsx|js|jsx)$/.test(file) && !file.includes("node_modules"),
    );
    expect(goSources).toEqual([]);
  });
});

describe("rules fail on a violating fixture", () => {
  it("reports cross-app imports", async () => {
    expect(await crossAppImports(fixture)).toEqual([
      "apps/alpha/src/index.ts -> apps/beta/src/index.ts",
    ]);
  });

  it("reports packages/nextjs importing apps and packages/go", async () => {
    const violations = await nextjsPackageImports(fixture);
    expect(violations).toContain("packages/nextjs/lib/src/index.ts -> apps/alpha/src/index.ts");
    expect(violations).toContain(
      "packages/nextjs/lib/src/index.ts: packages/nextjs must not import packages/go",
    );
  });

  it("reports import cycles", async () => {
    expect((await cycles(fixture)).length).toBeGreaterThan(0);
  });

  it("reports relative imports into packages", async () => {
    expect(await relativeImportsIntoPackages(fixture)).toEqual([
      "apps/alpha/src/index.ts: apps must import shared code by package name, not by relative path into packages/",
    ]);
  });

  it("reports a domain importing another domain", async () => {
    expect(await domainImports(fixture)).toEqual([
      "apps/alpha/src/domains/one/index.ts: a domain must not import another domain",
    ]);
  });

  it("reports manifests depending on app packages", () => {
    expect(manifestDependencies(fixture)).toEqual([
      "apps/beta/package.json depends on app package @fixture/alpha",
      "packages/nextjs/lib/package.json depends on app package @fixture/beta",
    ]);
  });
});
