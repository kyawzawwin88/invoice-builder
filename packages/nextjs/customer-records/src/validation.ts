import type { FieldDef, RecordKind, RecordValues } from "./definition";
import { refused, type RecordProblem, type Refused } from "./problem";

const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;
/** 0 to 100 with at most 2 decimals. */
const PERCENT = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 200;

export type Validated = { ok: true; values: RecordValues } | Refused;

/** What the form posts, as trimmed text; a missing or non-text field reads as empty. */
export function readValues(kind: RecordKind, formData: FormData): RecordValues {
  return Object.fromEntries(
    kind.fields.map(({ name }) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value.trim() : ""];
    }),
  );
}

function isDate(value: string): boolean {
  return DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
}

/** The problem with one non-empty value, judged by the field's type. Null when it is fine. */
function typeError(field: FieldDef, value: string, references: Readonly<Record<string, readonly string[]>>): RecordProblem | null {
  const { label } = field;
  switch (field.type) {
    case "text":
      return value.length > MAX_TEXT ? { key: "tooLong", values: { field: label, max: MAX_TEXT } } : null;
    case "date":
      return isDate(value) ? null : { key: "date", values: { field: label } };
    case "amount":
      return AMOUNT.test(value) ? null : { key: "amount", values: { field: label } };
    case "percent":
      return PERCENT.test(value) ? null : { key: "percent", values: { field: label } };
    case "select":
      return field.options.includes(value) ? null : { key: "choose", values: { field: label.toLowerCase() } };
    case "reference":
      return references[field.refKind]?.includes(value) ? null : { key: "reference", values: { field: label.toLowerCase() } };
  }
}

/** The first problem with one field's value, or null. */
function fieldError(field: FieldDef, values: RecordValues, references: Readonly<Record<string, readonly string[]>>): RecordProblem | null {
  const value = values[field.name];
  if (value === "") {
    return field.required ? { key: "required", values: { field: field.label } } : null;
  }
  const problem = typeError(field, value, references);
  if (problem) {
    return problem;
  }
  return field.notBefore && value < values[field.notBefore] ? { key: "beforeStart", values: { field: field.label } } : null;
}

/**
 * Checks values against the definition and returns the first problem. `references` holds, per
 * record kind, the ids of this customer's records that a `reference` field may point to.
 */
export function validateValues(
  kind: RecordKind,
  values: RecordValues,
  references: Readonly<Record<string, readonly string[]>>,
): Validated {
  for (const field of kind.fields) {
    const problem = fieldError(field, values, references);
    if (problem) {
      return refused(problem);
    }
  }
  return { ok: true, values };
}
