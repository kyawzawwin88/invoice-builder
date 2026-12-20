import type { RecordKind, RecordValues } from "./definition";

const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;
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
    const value = values[field.name];
    if (value === "") {
      if (field.required) {
        return { ok: false, error: `${field.label} is required` };
      }
      continue;
    }
    if (field.type === "text" && value.length > MAX_TEXT) {
      return { ok: false, error: `${field.label} must be at most ${MAX_TEXT} characters` };
    }
    if (field.type === "date" && !isDate(value)) {
      return { ok: false, error: `${field.label} must be a date` };
    }
    if (field.type === "amount" && !AMOUNT.test(value)) {
      return { ok: false, error: `${field.label} must be an amount such as 42.00` };
    }
    if (field.type === "select" && !field.options.includes(value)) {
      return { ok: false, error: `Choose a ${field.label.toLowerCase()} from the list` };
    }
    if (field.type === "reference" && !references[field.refKind]?.includes(value)) {
      return { ok: false, error: `Choose one of this customer's ${field.label.toLowerCase()}s` };
    }
    if (field.notBefore && value < values[field.notBefore]) {
      return { ok: false, error: `${field.label} must not be before the start date` };
    }
  }
  return { ok: true, values };
}
