import {
  TERMS,
  translateStored,
  translator,
  type Catalog,
  type Locale,
  type MessageArgs,
  type TermPlaceholder,
} from "@invoice-builder/nextjs-app-shell/i18n";

type English = Readonly<Record<string, string>>;
type Values = Readonly<Record<string, string | number>>;
type AnyTranslate = (key: string, values?: Values) => string;

/** A message that validation or a service returns: a key of its catalog, with the values the text needs. */
export type Problem<E extends English> = {
  [K in keyof E & string]: MessageArgs<E[K]> extends [] ? { key: K } : { key: K; values: MessageArgs<E[K]>[0] };
}[keyof E & string];

/** What is stored, and what emails and CSV files say: English, about "customers". */
const STORED: Required<Locale> = { language: "en", term: "customer" };

/** A returned message in the reader's language. */
export function problemText<E extends English>(catalog: Catalog<E>, problem: Problem<E>, locale: Required<Locale>): string {
  const t = translator(catalog, locale) as unknown as AnyTranslate;
  const { key, values } = problem as { key: string; values?: Values };
  return t(key, values);
}

/** A returned message as a background job stores it and a CSV file shows it. */
export const englishText = <E extends English>(catalog: Catalog<E>, problem: Problem<E>): string =>
  problemText(catalog, problem, STORED);

function withTerm(messages: English, locale: Required<Locale>): English {
  const forms = TERMS[locale.language][locale.term];
  const fill = (message: string) =>
    message.replace(/\{(\w+)\}/g, (all, name: string) => forms[name as TermPlaceholder] ?? all);
  return Object.fromEntries(Object.entries(messages).map(([key, message]) => [key, fill(message)]));
}

/**
 * The catalog as `translateStored` needs it: the term filled in, the stored English wording on one
 * side and the reader's wording, English or Burmese, on the other (the `my` slot).
 */
function storedCatalog(catalog: Catalog, locale: Required<Locale>): Catalog {
  return { en: withTerm(catalog.en, STORED), my: withTerm(catalog[locale.language], locale) };
}

/** Reasons that wrap other reasons; `translateStored` carries them over in English. */
const WRAPPED = /^(.*)(\. It was already synced from another .* record\.)$/s;

function known(catalogs: readonly Catalog[], stored: string, locale: Required<Locale>): string | null {
  for (const catalog of catalogs) {
    // "my" selects the reader's side of `storedCatalog`, so English also gets the app's term.
    const text = translateStored(storedCatalog(catalog, locale), "my", stored);
    if (text !== stored) {
      return text;
    }
  }
  return null;
}

/** One reason, or reasons joined by "; ", each translated; an unknown one stays as stored. */
const reasonsText = (catalogs: readonly Catalog[], stored: string, locale: Required<Locale>): string =>
  known(catalogs, stored, locale) ??
  stored
    .split("; ")
    .map((part) => known(catalogs, part, locale) ?? part)
    .join("; ");

/**
 * An English message that a job or service stored, in the reader's language. The catalogs are the
 * known set; anything else is shown as stored.
 */
export function storedText(catalogs: readonly Catalog[], stored: string, locale: Required<Locale>): string {
  const wrapped = WRAPPED.exec(stored);
  if (!wrapped) {
    return reasonsText(catalogs, stored, locale);
  }
  const [, reasons, tail] = wrapped;
  const template = `{reasons}${tail}`;
  return (known(catalogs, template, locale) ?? template).replace("{reasons}", () => reasonsText(catalogs, reasons, locale));
}
