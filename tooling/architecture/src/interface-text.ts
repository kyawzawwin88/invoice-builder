import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";
import { MACHINE_PROPERTIES, isAllowedFile, translatable } from "./interface-text-exceptions";
import type { Violations } from "./rules";

/** Attributes and properties whose value a user reads or a screen reader speaks. */
const VISIBLE =
  /^(aria-label|aria-description|aria-roledescription|aria-valuetext|data-label|placeholder|title|alt|label|description|caption|heading|subtitle|summary|message|error|warning|\w+(Label|Title|Description|Message|Text))$/;

const LETTER = /\p{L}/u;

interface Finding {
  node: ts.Node;
  text: string;
}

const isText = (node: ts.Node): node is ts.StringLiteralLike | ts.TemplateExpression =>
  ts.isStringLiteralLike(node) || ts.isTemplateExpression(node);

const wordsOfLiteral = (node: ts.StringLiteralLike | ts.TemplateExpression): string =>
  ts.isTemplateExpression(node)
    ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(" ")
    : node.text;

/** The literals an expression can evaluate to: itself, either side of a choice, or items of a list. */
function literals(node: ts.Expression): Finding[] {
  if (isText(node)) {
    return [{ node, text: wordsOfLiteral(node).trim() }];
  }
  if (ts.isConditionalExpression(node)) {
    return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  }
  if (ts.isBinaryExpression(node)) {
    const { kind } = node.operatorToken;
    const left = kind === ts.SyntaxKind.AmpersandAmpersandToken ? [] : literals(node.left);
    const comparison = kind >= ts.SyntaxKind.LessThanToken && kind <= ts.SyntaxKind.ExclamationEqualsEqualsToken;
    return comparison ? [] : [...left, ...literals(node.right)];
  }
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return literals(node.expression);
  }
  return ts.isArrayLiteralExpression(node) ? node.elements.flatMap(literals) : [];
}

/** A quoted name without its quotes; any other name as written. */
const nameOf = (name: ts.PropertyName | ts.JsxAttributeName): string =>
  ts.isStringLiteralLike(name) ? name.text : name.getText();

/**
 * A definition that carries its Burmese words in a `my` property keeps its English beside them, so
 * the English there is the English catalogue.
 */
function isBilingual(node: ts.Node): boolean {
  for (let current: ts.Node | undefined = node; current; current = current.parent) {
    const isMy = (property: ts.ObjectLiteralElementLike) => property.name !== undefined && nameOf(property.name) === "my";
    if (ts.isObjectLiteralExpression(current) && current.properties.some(isMy)) {
      return true;
    }
  }
  return false;
}

/** A lower-case or camelCase word in a property is a key or a code, such as a typed message key. */
const IDENTIFIER = /^[a-z][A-Za-z]*$/;

function propertyTexts(node: ts.PropertyAssignment): Finding[] {
  const name = nameOf(node.name);
  if (!VISIBLE.test(name) || MACHINE_PROPERTIES.has(name) || isBilingual(node)) {
    return [];
  }
  return literals(node.initializer).filter(({ text }) => !IDENTIFIER.test(text));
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

/** `path:line: "text"` for every hardcoded interface text in one source file. */
export function findText(path: string, code: string): Violations {
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
  const found: Violations = [];
  const visit = (node: ts.Node) => {
    // Catalogue definitions are where the wording belongs.
    if (ts.isCallExpression(node) && node.expression.getText() === "defineMessages") {
      return;
    }
    for (const { node: at, text } of textsAt(node)) {
      if (LETTER.test(translatable(text))) {
        const line = source.getLineAndCharacterOfPosition(at.getStart()).line + 1;
        found.push(`${path}:${line}: ${JSON.stringify(text)}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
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
