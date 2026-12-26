export type Language = "en" | "my";

export const LANGUAGES: readonly Language[] = ["en", "my"];
export const DEFAULT_LANGUAGE: Language = "en";
/** Shared like `ib-theme`: cookies ignore ports, so every app on the same host reads it. */
export const LANGUAGE_COOKIE = "ib-lang";
export const LANGUAGE_COOKIE_OPTIONS = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" } as const;

/** Anything other than a supported language, such as a missing or tampered value, means English. */
export function parseLanguage(value: unknown): Language {
  return LANGUAGES.find((language) => language === value) ?? DEFAULT_LANGUAGE;
}
