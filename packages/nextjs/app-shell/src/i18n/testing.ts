import { LANGUAGES } from "./language";
import { TERM_PLACEHOLDERS } from "./terms";
import type { Catalog } from "./translate";

/**
 * The placeholders of a message. The term ones count as one: Burmese has no capitals, and may take
 * the singular where English takes the plural.
 */
function placeholdersOf(message: string): string {
  const names = [...message.matchAll(/\{(\w+)\}/g)].map(([, name]) =>
    (TERM_PLACEHOLDERS as readonly string[]).includes(name) ? "term" : name,
  );
  return [...new Set(names)].sort().join(",");
}

function problemsOf(name: string, { en, my }: Catalog): string[] {
  const keys = [...new Set([...Object.keys(en), ...Object.keys(my)])];
  return keys.flatMap((key) => {
    const messages: Record<string, string | undefined> = { en: en[key], my: my[key] };
    const empty = LANGUAGES.filter((language) => !messages[language]?.trim());
    if (empty.length > 0) {
      return empty.map((language) => `${name}.${key}: missing or empty in ${language}`);
    }
    return placeholdersOf(en[key]) === placeholdersOf(my[key]) ? [] : [`${name}.${key}: placeholders differ`];
  });
}

/**
 * For each package's parity test: every exported catalog of a messages module must have the same
 * keys and placeholders in both languages, with no empty message. A module without catalogs fails.
 */
export function catalogProblems(module: Readonly<Record<string, unknown>>): string[] {
  const catalogs = Object.entries(module).filter(
    (entry): entry is [string, Catalog] => typeof entry[1] === "object" && entry[1] !== null && "en" in entry[1],
  );
  if (catalogs.length === 0) {
    return ["no catalog exported"];
  }
  return catalogs.flatMap(([name, catalog]) => problemsOf(name, catalog));
}
