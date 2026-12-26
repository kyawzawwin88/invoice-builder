import ts from "typescript";

export interface Finding {
  node: ts.Node;
  text: string;
}

const isText = (node: ts.Node): node is ts.StringLiteralLike | ts.TemplateExpression =>
  ts.isStringLiteralLike(node) || ts.isTemplateExpression(node);

const wordsOfLiteral = (node: ts.StringLiteralLike | ts.TemplateExpression): string =>
  ts.isTemplateExpression(node)
    ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(" ")
    : node.text;

/** Operators whose result is never wording from their left side. */
const RIGHT_SIDE_ONLY: ReadonlySet<ts.SyntaxKind> = new Set([ts.SyntaxKind.AmpersandAmpersandToken]);

/** The literals an expression can evaluate to: itself, either side of a choice, or items of a list. */
export function literals(node: ts.Expression): Finding[] {
  if (isText(node)) {
    return [{ node, text: wordsOfLiteral(node).trim() }];
  }
  if (ts.isConditionalExpression(node)) {
    return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  }
  if (ts.isBinaryExpression(node)) {
    const { kind } = node.operatorToken;
    const left = RIGHT_SIDE_ONLY.has(kind) ? [] : literals(node.left);
    const comparison = kind >= ts.SyntaxKind.LessThanToken && kind <= ts.SyntaxKind.ExclamationEqualsEqualsToken;
    return comparison ? [] : [...left, ...literals(node.right)];
  }
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return literals(node.expression);
  }
  return ts.isArrayLiteralExpression(node) ? node.elements.flatMap(literals) : [];
}

/** A quoted name without its quotes; any other name as written. */
export const nameOf = (name: ts.PropertyName | ts.JsxAttributeName): string =>
  ts.isStringLiteralLike(name) ? name.text : name.getText();

/**
 * A definition that carries its Burmese words in a `my` property keeps its English beside them, so
 * the English there is the English catalogue.
 */
export function isBilingual(node: ts.Node): boolean {
  for (let current: ts.Node | undefined = node; current; current = current.parent) {
    const isMy = (property: ts.ObjectLiteralElementLike) => property.name !== undefined && nameOf(property.name) === "my";
    if (ts.isObjectLiteralExpression(current) && current.properties.some(isMy)) {
      return true;
    }
  }
  return false;
}

/** A lower-case or camelCase word as a value is a key or a code, such as a typed message key. */
const IDENTIFIER = /^[a-z][A-Za-z]*$/;

/** The literals of an expression that a user could read: keys and codes left out. */
export const readable = (node: ts.Expression): Finding[] => literals(node).filter(({ text }) => !IDENTIFIER.test(text));
