import type { Metadata } from "next";
import type { AppId } from "./catalog";
import { getLanguage } from "./i18n/server";
import { translator } from "./i18n/translate";
import { APP_NAMES, APP_USE_CASES } from "./messages/apps";

/** An app's page title and description in the request's language. */
export async function appMetadata(appId: AppId): Promise<Metadata> {
  const language = await getLanguage();
  return {
    title: `${translator(APP_NAMES, { language })(appId)} | Invoice Builder`,
    description: translator(APP_USE_CASES, { language })(appId),
  };
}
