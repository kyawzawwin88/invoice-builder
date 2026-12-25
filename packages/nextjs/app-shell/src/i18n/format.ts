import type { Language } from "./language";

/** Burmese month and day names with Latin digits, the digits amounts and invoice numbers use. */
export const DATE_LOCALES: Readonly<Record<Language, string>> = { en: "en", my: "my-u-nu-latn" };

/** Formats a date for the language. The value is unchanged, and the time zone is UTC unless another is given. */
export function formatDate(
  date: Date,
  language: Language,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[language], { timeZone: "UTC", ...options }).format(date);
}
