import ts from "typescript";
import { isBilingual, nameOf, readable, type Finding } from "./interface-text-literals";

/** The last word of a name that holds wording, whatever its case style. */
const MAP_WORDS: ReadonlySet<string> = new Set(["label", "labels", "text", "title", "titles", "message", "messages", "error", "errors"]);

/** Splits STATUS_LABELS, statusLabels, StatusLabels and status-labels alike; `context` is one word. */
const WORD_BREAK = /[_-]|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/;

const isMapName = (name: string): boolean => MAP_WORDS.has(name.split(WORD_BREAK).at(-1)!.toLowerCase());

/** `set*Error`, `set*Message` and `set*Status`. */
const SETTER = /^set\w*(Error|Message|Status)$/;
/** `toast(...)`, `toast.success(...)`, `showToast(...)`, `notify(...)`. */
const NOTIFIER = /(^|\.)\w*(toast|notify)\w*(\.\w+)?$/i;

/** Operators that give their left side the value of their right side. Compound ones do not count. */
const ASSIGNMENTS: ReadonlySet<ts.SyntaxKind> = new Set([ts.SyntaxKind.EqualsToken]);

/** The expression under type wrappers, parentheses and `Object.freeze`. */
function unwrap(node: ts.Expression): ts.Expression {
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return unwrap(node.expression);
  }
  const frozen = ts.isCallExpression(node) && node.expression.getText() === "Object.freeze";
  return frozen && node.arguments.length > 0 ? unwrap(node.arguments[0]) : node;
}

/** `{ key, values }` names a message in a catalogue (a typed `Problem`); its key is not wording. */
function isMessageReference(node: ts.ObjectLiteralExpression): boolean {
  const names = node.properties.map((property) => property.name && nameOf(property.name));
  return names.includes("key") && names.every((name) => name === "key" || name === "values");
}

/** The text among the values of an object literal, nested objects and one-line functions included. */
function valueTexts(value: ts.Expression): Finding[] {
  const node = unwrap(value);
  if (ts.isObjectLiteralExpression(node)) {
    if (isMessageReference(node)) {
      return [];
    }
    return node.properties.flatMap((property) => (ts.isPropertyAssignment(property) ? valueTexts(property.initializer) : []));
  }
  if (ts.isArrowFunction(node)) {
    return ts.isBlock(node.body) ? [] : valueTexts(node.body);
  }
  return readable(node);
}

/** The name a node gives a value, and that value. */
function assignment(node: ts.Node): [string, ts.Expression] | null {
  if (ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isPropertyAssignment(node)) {
    return node.initializer ? [nameOf(node.name as ts.PropertyName), node.initializer] : null;
  }
  const assigns = ts.isBinaryExpression(node) && ASSIGNMENTS.has(node.operatorToken.kind);
  return assigns ? [node.left.getText().split(".").at(-1)!, node.right] : null;
}

/** The wording of a label map: an object literal assigned to a name that says it holds wording. */
export function mapTexts(node: ts.Node): Finding[] {
  const [name, value] = assignment(node) ?? [];
  if (!value || !isMapName(name!) || !ts.isObjectLiteralExpression(unwrap(value)) || isBilingual(unwrap(value))) {
    return [];
  }
  return valueTexts(value);
}

/** Wording passed straight to a state setter or a notifier. */
export function callTexts(node: ts.Node): Finding[] {
  if (!ts.isCallExpression(node)) {
    return [];
  }
  const callee = node.expression.getText();
  if (NOTIFIER.test(callee)) {
    return node.arguments.flatMap(valueTexts);
  }
  return SETTER.test(callee.split(".").at(-1)!) ? node.arguments.flatMap(readable) : [];
}
