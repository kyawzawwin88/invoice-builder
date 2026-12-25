import type { Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { localizeMessage } from "./localize";
import { CONTACT_ERRORS } from "./messages/contact-errors";
import { EXPORT_ERRORS } from "./messages/export";
import { FIELD_ERRORS } from "./messages/field-errors";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { SYNC_ERRORS } from "./messages/sync-errors";
import { TEXT_ERRORS } from "./messages/text-errors";

const ALL = [FIELD_ERRORS, CONTACT_ERRORS, TEXT_ERRORS, IMPORT_ERRORS, EXPORT_ERRORS, SYNC_ERRORS];

/** Any English message this package's services return or store, in the reader's language. */
export function localizeCustomerMessage(text: string, locale: Locale): string {
  return localizeMessage(ALL, text, locale);
}
