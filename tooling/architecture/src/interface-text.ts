import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";
import { MACHINE_PROPERTIES, isAllowedFile, translatable } from "./interface-text-exceptions";
import { isBilingual, literals, nameOf, readable, type Finding } from "./interface-text-literals";
import { callTexts, mapTexts } from "./interface-text-sinks";
import type { Violations } from "./rules";

/** Attributes and properties whose value a user reads or a screen reader speaks. */
const VISIBLE =
  /^(aria-label|aria-description|aria-roledescription|aria-valuetext|data-label|placeholder|title|alt|label|description|caption|heading|subtitle|summary|message|error|warning|\w+(Label|Title|Description|Message|Text))$/;

function propertyTexts(node: ts.PropertyAssignment): Finding[] {
  const name = nameOf(node.name);
  if (!VISIBLE.test(name) || MACHINE_PROPERTIES.has(name) || isBilingual(node)) {
    return [];
  }
  return readable(node.initializer);
}

/** The interface text one node writes itself. */
function textsAt(node: ts.Node): Finding[] {
  if (ts.isJsxText(node)) {
    return [{ node, text: node.text.trim() }];
  }
  if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) {
    return literals(node.expression);
  }
  if (ts.isJsxAttribute(node) && node.initializer && VISIBLE.test(nameOf(node.name))) {
    const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
    return value ? literals(value) : [];
  }
  return ts.isPropertyAssignment(node) ? propertyTexts(node) : [];
}

const LETTER = /\p{L}/u;

/** `path:line: "text"` for every hardcoded interface text in one source file. */
export function findText(path: string, code: string): Violations {
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
  // Keyed by node: a `label` inside a LABELS map is one finding, not two.
  const found = new Map<ts.Node, string>();
  const visit = (node: ts.Node) => {
    // Catalogue definitions are where the wording belongs.
    if (ts.isCallExpression(node) && node.expression.getText() === "defineMessages") {
      return;
    }
    for (const { node: at, text } of [...textsAt(node), ...mapTexts(node), ...callTexts(node)]) {
      if (LETTER.test(translatable(text))) {
        const line = source.getLineAndCharacterOfPosition(at.getStart()).line + 1;
        found.set(at, `${path}:${line}: ${JSON.stringify(text)}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...found.values()];
}

const SOURCE = /\.(tsx?|jsx?)$/;
const TEST = /(\.test\.|\.d\.ts$|test-support|\/__tests__\/|\/test\/)/;

function sourcesUnder(root: string, group: string): string[] {
  return readdirSync(join(root, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const source = join(root, group, entry.name, "src");
      return readdirSync(source, { recursive: true, encoding: "utf8" }).map((file) => join(source, file));
    })
    .map((file) => relative(root, file).split(sep).join("/"));
}

/** Non-test source under apps/ and packages/nextjs/ writes no interface text of its own. */
export function hardcodedInterfaceText(root: string): Violations {
  return [...sourcesUnder(root, "apps"), ...sourcesUnder(root, "packages/nextjs")]
    .filter((path) => SOURCE.test(path) && !TEST.test(path) && !isAllowedFile(path))
    .sort((left, right) => left.localeCompare(right))
    .flatMap((path) => findText(path, readFileSync(join(root, path), "utf8")));
}
