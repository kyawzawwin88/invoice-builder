import {
  translator,
  type Language,
  type Locale,
  type MessageArgs,
  type Translate,
} from "@invoice-builder/nextjs-app-shell/i18n";
import { ERROR_MESSAGES } from "./messages/errors";

type English = (typeof ERROR_MESSAGES)["en"];
export type ErrorKey = keyof English;
type PlainKey = { [K in ErrorKey]: MessageArgs<English[K]> extends [] ? K : never }[ErrorKey];
type ValuedKey = {
  [K in ErrorKey]: MessageArgs<English[K]> extends [] ? never : { key: K; values: MessageArgs<English[K]>[0] };
}[ErrorKey];

/** A refusal: a key, a key with its values, or words the app supplies in every language. */
export type ErrorMessage = PlainKey | ValuedKey | Readonly<Record<Language, string>>;

/** English for an app that bills customers: what a view or action uses when it is given no locale. */
export const ENGLISH: Locale = { language: "en", term: "customer" };

/** The message in the reader's language and the app's term. */
export function errorText(message: ErrorMessage, locale: Locale): string {
  if (typeof message !== "string" && !("key" in message)) {
    return message[locale.language];
  }
  const t = translator(ERROR_MESSAGES, locale) as Translate<Record<string, string>> as (
    key: string,
    values?: object,
  ) => string;
  return typeof message === "string" ? t(message) : t(message.key, message.values);
}

/** Every error of a record of errors, such as those of the invoice fields, worded. */
export function errorTexts<Field extends string>(
  errors: Partial<Record<Field, ErrorMessage>>,
  locale: Locale,
): Partial<Record<Field, string>> {
  const entries = Object.entries(errors) as [Field, ErrorMessage][];
  return Object.fromEntries(entries.map(([field, message]) => [field, errorText(message, locale)])) as Partial<
    Record<Field, string>
  >;
}
