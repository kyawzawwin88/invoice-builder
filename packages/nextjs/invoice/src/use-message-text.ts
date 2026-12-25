"use client";

import { useLocale } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { Catalog } from "@invoice-builder/nextjs-app-shell/i18n";
import { translateMessage } from "./translate-message";

/** `translateMessage` in the current locale. */
export function useMessageText(appMessages?: Catalog) {
  const locale = useLocale();
  return (message: string) => translateMessage(message, locale, appMessages);
}
