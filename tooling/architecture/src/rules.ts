import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { projectFiles, type FileInfo } from "archunit";

export interface Workspace {
  /** Absolute repository (or fixture) root. */
  root: string;
  /** Absolute tsconfig that lists the source files ArchUnitTS analyses. */
  tsConfig: string;
}

export type Violations = string[];

const IMPORT_SPECIFIER = /(?:from|import)[\s(]*["']([^"']+)["']/g;

function describe(violation: unknown): string {
  const dependency = (violation as { dependency?: { sourceLabel: string; targetLabel: string } })
    .dependency;
  if (dependency) {
    return `${dependency.sourceLabel} -> ${dependency.targetLabel}`;
  }
  const { message, fileInfo } = violation as { message: string; fileInfo: FileInfo };
  return `${fileInfo.path}: ${message}`;
}

function list(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
}

export function listApps(root: string): string[] {
  return list(join(root, "apps"));
}

/**
 * Resolved repo-relative targets of every relative import in a file. The file is read
 * here because ArchUnitTS reads `FileInfo.content` relative to the process cwd.
 */
function relativeImportTargets(workspace: Workspace, file: FileInfo): string[] {
  const fileDir = resolve(workspace.root, dirname(file.path));
  const content = readFileSync(resolve(workspace.root, file.path), "utf8");
  return [...content.matchAll(IMPORT_SPECIFIER)]
    .map((match) => match[1])
    .filter((specifier) => specifier.startsWith("."))
    .map((specifier) => relative(workspace.root, resolve(fileDir, specifier)));
}

/** No app imports files of another app. */
export async function crossAppImports(workspace: Workspace): Promise<Violations> {
  const apps = listApps(workspace.root);
  const results = await Promise.all(
    apps.flatMap((app) =>
      apps
        .filter((other) => other !== app)
        .map((other) =>
          projectFiles(workspace.tsConfig)
            .inFolder(`apps/${app}/**`)
            .shouldNot()
            .dependOnFiles()
            .inFolder(`apps/${other}/**`)
            .check(),
        ),
    ),
  );
  return results.flat().map(describe);
}

/**
 * packages/nextjs never imports apps/ or packages/go. The go check is path-based because
 * packages/go does not exist yet and ArchUnitTS rejects an empty target folder.
 */
export async function nextjsPackageImports(workspace: Workspace): Promise<Violations> {
  const apps = await projectFiles(workspace.tsConfig)
    .inFolder("packages/nextjs/**")
    .shouldNot()
    .dependOnFiles()
    .inFolder("apps/**")
    .check();
  const go = await projectFiles(workspace.tsConfig)
    .inFolder("packages/nextjs/**")
    .should()
    .adhereTo(
      (file) =>
        relativeImportTargets(workspace, file).every((target) => !target.startsWith("packages/go")),
      "packages/nextjs must not import packages/go",
    )
    .check();
  return [...apps, ...go].map(describe);
}

/** No import cycles inside apps or inside packages. */
export async function cycles(workspace: Workspace): Promise<Violations> {
  const results = await Promise.all(
    ["apps/**", "packages/**"].map((folder) =>
      projectFiles(workspace.tsConfig).inFolder(folder).should().haveNoCycles().check(),
    ),
  );
  return results.flat().map((violation) => JSON.stringify(violation));
}

/** Apps import shared code by package name, never by relative path into packages/. */
export async function relativeImportsIntoPackages(workspace: Workspace): Promise<Violations> {
  const results = await projectFiles(workspace.tsConfig)
    .inFolder("apps/**")
    .should()
    .adhereTo(
      (file) =>
        relativeImportTargets(workspace, file).every((target) => !target.startsWith("packages/")),
      "apps must import shared code by package name, not by relative path into packages/",
    )
    .check();
  return results.map(describe);
}

/** Workspace manifests: no app depends on another app, no shared package depends on an app. */
export function manifestDependencies(workspace: Workspace): Violations {
  const apps = listApps(workspace.root);
  const sharedDirs = list(join(workspace.root, "packages", "nextjs")).map((name) =>
    join("packages", "nextjs", name),
  );
  const manifests = [...apps.map((app) => join("apps", app)), ...sharedDirs];
  const appNames = new Set(
    apps.map(
      (app) =>
        (
          JSON.parse(
            readFileSync(join(workspace.root, "apps", app, "package.json"), "utf8"),
          ) as { name: string }
        ).name,
    ),
  );
  return manifests.flatMap((dir) => {
    const manifest = JSON.parse(readFileSync(join(workspace.root, dir, "package.json"), "utf8")) as {
      name: string;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const declared = Object.keys({
      ...manifest.dependencies,
      ...manifest.devDependencies,
      ...manifest.peerDependencies,
    });
    return declared
      .filter((name) => appNames.has(name) && name !== manifest.name)
      .map((name) => `${dir}/package.json depends on app package ${name}`);
  });
}

const DOMAIN_FILE = /^apps\/[^/]+\/src\/domains\/([^/]+)\//;
const DOMAIN_TARGET = /^apps\/[^/]+\/src\/domains\/([^/]+)(?:\/|$)/;

/** A domain never imports another domain of the same app; cross-domain needs go through packages. */
export async function domainImports(workspace: Workspace): Promise<Violations> {
  const results = await projectFiles(workspace.tsConfig)
    .inFolder("apps/**")
    .should()
    .adhereTo((file) => {
      const own = DOMAIN_FILE.exec(file.path)?.[1];
      return (
        own === undefined ||
        relativeImportTargets(workspace, file).every(
          (target) => (DOMAIN_TARGET.exec(target)?.[1] ?? own) === own,
        )
      );
    }, "a domain must not import another domain")
    .check();
  return results.map(describe);
}
