export type ReasonValidation = { ok: true; value: string } | { ok: false; error: string };

/** The reason as stored: trimmed, with each line break a form sends counted as one character. */
export function validateReason(text: string, maxLength: number): ReasonValidation {
  const value = text.replaceAll("\r\n", "\n").trim();
  if (!value) {
    return { ok: false, error: "Reason is required" };
  }
  if (value.length > maxLength) {
    return { ok: false, error: `Reason must be at most ${maxLength} characters` };
  }
  return { ok: true, value };
}
