import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, parseLanguage, type Language } from "./language";

/**
 * The language of the current request, for server components and server actions. Emails, PDFs and
 * CSV files stay English, so the code that writes them must not call this.
 */
export async function getLanguage(): Promise<Language> {
  return parseLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
}
