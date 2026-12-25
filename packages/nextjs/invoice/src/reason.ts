import { english } from "./messages/errors";

export type ReasonValidation = { ok: true; value: string } | { ok: false; error: string };

/** The reason as stored: trimmed, with each line break a form sends counted as one character. */
export function validateReason(text: string, maxLength: number): ReasonValidation {
  const value = text.replaceAll("\r\n", "\n").trim();
  if (!value) {
    return { ok: false, error: english("reasonRequired") };
  }
  if (value.length > maxLength) {
    return { ok: false, error: english("reasonLong", { max: maxLength }) };
  }
  return { ok: true, value };
}
