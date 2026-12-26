import type { Language } from "./language";
import { translator, type Catalog, type Translate } from "./translate";

/**
 * The values `stored` gives the placeholders of `template`, or null when it is another message.
 * Each placeholder takes the shortest value that reaches the next literal. It never looks back, so
 * the time is linear in the length of `stored`; a backtracking expression here is not.
 */
function valuesOf(template: string, stored: string): Record<string, string> | null {
  const parts = template.split(/\{(\w+)\}/);
  if (parts.length === 1) {
    return stored === template ? {} : null;
  }
  const [head] = parts;
  const tail = parts[parts.length - 1];
  const end = stored.length - tail.length;
  if (!stored.startsWith(head) || !stored.endsWith(tail)) {
    return null;
  }
  const values: [name: string, value: string][] = [];
  let from = head.length;
  for (let index = 1; index < parts.length - 2; index += 2) {
    const literal = parts[index + 1];
    const at = stored.indexOf(literal, from);
    if (at < 0) {
      return null;
    }
    values.push([parts[index], stored.slice(from, at)]);
    from = at + literal.length;
  }
  // The closing literal must not overlap what is already matched.
  return from > end ? null : Object.fromEntries([...values, [parts[parts.length - 2], stored.slice(from, end)]]);
}

/**
 * An English message that was stored, or returned by code with no user language, in the language of
 * the page that shows it. The catalog is the known set; anything else is shown as stored.
 */
export function translateStored<E extends Readonly<Record<string, string>>>(
  catalog: Catalog<E>,
  language: Language,
  stored: string,
): string {
  if (language === "en") {
    return stored;
  }
  const t = translator(catalog, { language }) as Translate<Record<string, string>> as (
    key: string,
    values: Readonly<Record<string, string>>,
  ) => string;
  for (const [key, template] of Object.entries(catalog.en)) {
    const values = valuesOf(template, stored);
    if (values) {
      return t(key, values);
    }
  }
  return stored;
}
