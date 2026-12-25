import type { Language } from "./language";
import { TERM_PLACEHOLDERS, TERMS, type Term, type TermPlaceholder } from "./terms";

type English = Readonly<Record<string, string>>;

/** One set of messages in every language. */
export interface Catalog<E extends English = English> {
  en: E;
  my: Readonly<Record<keyof E, string>>;
}

/** What a page is rendered in. `term` is needed only for messages that name the people an app bills. */
export interface Locale {
  language: Language;
  term?: Term;
}

type Placeholders<S> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | Placeholders<Rest> : never;
type Values<S> = Exclude<Placeholders<S>, TermPlaceholder>;

/** The values a message needs beyond the app's terms: none, or one for each of its other placeholders. */
export type MessageArgs<S> = [Values<S>] extends [never] ? [] : [values: Readonly<Record<Values<S>, string | number>>];

export type Translate<E extends English> = <K extends keyof E & string>(key: K, ...args: MessageArgs<E[K]>) => string;

/** Declares messages in both languages; a key missing from either is a type error. */
export function defineMessages<const E extends English>(
  en: E,
  my: Readonly<Record<keyof NoInfer<E>, string>>,
): Catalog<E> {
  return { en, my };
}

function fill(message: string, locale: Locale, values: Readonly<Record<string, string | number>>): string {
  return message.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const isTerm = (TERM_PLACEHOLDERS as readonly string[]).includes(name);
    const value = isTerm ? locale.term && TERMS[locale.language][locale.term][name as TermPlaceholder] : values[name];
    if (value === undefined) {
      throw new Error(`No value for {${name}} in "${message}"`);
    }
    return String(value);
  });
}

/** The messages of a catalog in one locale. There is no fallback to another language. */
export function translator<E extends English>(catalog: Catalog<E>, locale: Locale): Translate<E> {
  return (key, ...args) => fill(catalog[locale.language][key], locale, args[0] ?? {});
}
