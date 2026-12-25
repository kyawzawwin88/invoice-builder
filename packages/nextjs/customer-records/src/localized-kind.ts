import type { Language } from "@invoice-builder/nextjs-app-shell/i18n";
import type { RecordKind, RecordKindText } from "./definition";

/** The words a kind still lacks in Burmese; each app tests that its own kinds report none. */
export function untranslatedWords(kind: RecordKind): string[] {
  const { my } = kind;
  const missing = (text: string | undefined, name: string) => (text?.trim() ? [] : [`${kind.kind}.${name}`]);
  return [
    ...missing(my?.title, "title"),
    ...missing(my?.noun, "noun"),
    ...kind.fields.flatMap((field) => [
      ...missing(my?.fields[field.name], field.name),
      ...(field.type === "select" ? field.options.flatMap((option) => missing(my?.options?.[option], option)) : []),
    ]),
  ];
}

const englishWords = (kind: RecordKind): RecordKindText => ({
  title: kind.title,
  noun: kind.noun,
  fields: Object.fromEntries(kind.fields.map((field) => [field.name, field.label])),
});

/**
 * The words of a kind in the reader's language. A kind that has no Burmese words yet keeps its
 * English ones; one that has them must have all of them.
 */
export function wordsOf(kind: RecordKind, language: Language) {
  const translated = language === "my" ? kind.my : undefined;
  const text = translated ?? englishWords(kind);
  if (translated && untranslatedWords(kind).length > 0) {
    throw new Error(`Missing Burmese words: ${untranslatedWords(kind).join(", ")}`);
  }
  return {
    title: text.title,
    noun: text.noun,
    field: (name: string) => text.fields[name],
    option: (value: string) => text.options?.[value] ?? value,
    /** An English word that an error message names: a field label in any letter case, or else the noun. */
    word(english: string): string {
      const field = kind.fields.find((candidate) => candidate.label.toLowerCase() === english.toLowerCase());
      return field ? text.fields[field.name] : text.noun;
    },
  };
}
