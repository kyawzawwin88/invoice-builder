"use server";

import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_OPTIONS, parseLanguage } from "./language";

/** Stores the chosen language. Setting a cookie in a server action renders the current page again. */
export async function setLanguage(language: string): Promise<void> {
  (await cookies()).set(LANGUAGE_COOKIE, parseLanguage(language), LANGUAGE_COOKIE_OPTIONS);
}
