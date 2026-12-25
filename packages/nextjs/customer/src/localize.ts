import { TERMS, translator, type Catalog, type Locale, type TermPlaceholder } from "@invoice-builder/nextjs-app-shell/i18n";

type Values = Readonly<Record<string, string | number>>;
type AnyTranslate = (key: string, values?: Values) => string;

/** The wording the services write and the background jobs store: English, about "customers". */
const STORED: Locale = { language: "en", term: "customer" };

const translate = (catalog: Catalog, locale: Locale) => translator(catalog, locale) as unknown as AnyTranslate;

/** The English text of a message, for services, stored messages and CSV files. */
export function englishMessage(catalog: Catalog, key: string, values?: Values): string {
  return translate(catalog, STORED)(key, values);
}

/** A `{reasons}` value is itself one or more known messages. */
const NESTED = "reasons";

const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

function pattern(template: string): RegExp {
  const source = template
    .split(/\{(\w+)\}/)
    .map((part, index) => {
      if (index % 2 === 0) {
        return escape(part);
      }
      const term = TERMS.en.customer[part as TermPlaceholder];
      return term ? escape(term) : `(?<${part}>.+)`;
    })
    .join("");
  return new RegExp(`^${source}$`, "s");
}

/** The longest template wins, so a specific message beats a general one that also matches. */
function match(catalogs: readonly Catalog[], text: string) {
  const known = catalogs.flatMap((catalog) => Object.keys(catalog.en).map((key) => ({ catalog, key })));
  known.sort((a, b) => b.catalog.en[b.key].length - a.catalog.en[a.key].length);
  for (const { catalog, key } of known) {
    const found = pattern(catalog.en[key]).exec(text);
    if (found) {
      return { catalog, key, values: { ...found.groups } };
    }
  }
  return null;
}

function lookup(catalogs: readonly Catalog[], text: string, locale: Locale): string | null {
  const found = match(catalogs, text);
  if (found) {
    if (found.values[NESTED] !== undefined) {
      found.values[NESTED] = lookup(catalogs, found.values[NESTED], locale) ?? found.values[NESTED];
    }
    return translate(found.catalog, locale)(found.key, found.values);
  }
  const parts = text.split("; ");
  const translated = parts.length > 1 ? parts.map((part) => lookup(catalogs, part, locale)) : [null];
  return translated.every((part) => part !== null) ? translated.join("; ") : null;
}

/**
 * Puts an English message that a service returned, or a job stored, into the reader's language by
 * looking it up in the known set of one or more catalogs. An unknown message is returned as stored.
 */
export function localizeMessage(catalogs: Catalog | readonly Catalog[], text: string, locale: Locale): string {
  return lookup(([] as Catalog[]).concat(catalogs), text, locale) ?? text;
}
