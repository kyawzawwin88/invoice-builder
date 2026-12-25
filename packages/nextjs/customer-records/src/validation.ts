import type { FieldDef, RecordKind, RecordValues } from "./definition";

const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;
/** 0 to 100 with at most 2 decimals. */
const PERCENT = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 200;

export type Validated = { ok: true; values: RecordValues } | { ok: false; error: string };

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
function typeError(field: FieldDef, value: string, references: Readonly<Record<string, readonly string[]>>): string | null {
  switch (field.type) {
    case "text":
      return value.length > MAX_TEXT ? `${field.label} must be at most ${MAX_TEXT} characters` : null;
    case "date":
      return isDate(value) ? null : `${field.label} must be a date`;
    case "amount":
      return AMOUNT.test(value) ? null : `${field.label} must be an amount such as 42.00`;
    case "percent":
      return PERCENT.test(value) ? null : `${field.label} must be from 0 to 100 with at most 2 decimals`;
    case "select":
      return field.options.includes(value) ? null : `Choose a ${field.label.toLowerCase()} from the list`;
    case "reference":
      return references[field.refKind]?.includes(value) ? null : `Choose one of this customer's ${field.label.toLowerCase()}s`;
  }
}

/** The first problem with one field's value, or null. */
function fieldError(field: FieldDef, values: RecordValues, references: Readonly<Record<string, readonly string[]>>): string | null {
  const value = values[field.name];
  if (value === "") {
    return field.required ? `${field.label} is required` : null;
  }
  const problem = typeError(field, value, references);
  if (problem) {
    return problem;
  }
  return field.notBefore && value < values[field.notBefore] ? `${field.label} must not be before the start date` : null;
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
    const error = fieldError(field, values, references);
    if (error) {
      return { ok: false, error };
    }
  }
  return { ok: true, values };
}
