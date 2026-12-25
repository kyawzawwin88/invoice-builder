import type { TEXT_ERRORS } from "./messages/text-errors";
import type { Problem } from "./problem";

/** Internal free-text note on a customer. Never copied to invoices or sent to the client. */
export interface Note {
  id: string;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_NOTE_LENGTH = 2000;
export const MAX_TAG_LENGTH = 40;

export type TextProblem = Problem<(typeof TEXT_ERRORS)["en"]>;
export type TextCheck = { ok: true; value: string } | { ok: false; error: TextProblem };

function checkText(raw: string, field: "note" | "tag", max: number): TextCheck {
  const value = raw.trim();
  if (!value) {
    return { ok: false, error: { key: `${field}Required` } };
  }
  if (value.length > max) {
    return { ok: false, error: { key: `${field}TooLong`, values: { max } } };
  }
  return { ok: true, value };
}

export const validateNote = (raw: string): TextCheck => checkText(raw, "note", MAX_NOTE_LENGTH);
export const validateTag = (raw: string): TextCheck => checkText(raw, "tag", MAX_TAG_LENGTH);

/** Reads one text field of a submitted form; anything but text counts as empty. */
export function readTextField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Tags match ignoring case and surrounding space. */
export const sameTag = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

export const hasTag = (tags: readonly string[] | undefined, tag: string): boolean =>
  (tags ?? []).some((candidate) => sameTag(candidate, tag));

/** Every distinct tag across customers, first spelling kept, sorted by name. */
export function workspaceTags(customers: readonly { tags?: readonly string[] }[]): string[] {
  const seen = new Map<string, string>();
  for (const tag of customers.flatMap((customer) => customer.tags ?? [])) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, tag);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}
