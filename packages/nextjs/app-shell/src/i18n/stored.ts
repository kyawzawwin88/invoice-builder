import type { Language } from "./language";
import { translator, type Catalog, type Translate } from "./translate";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The values `stored` gives the placeholders of `template`, or null when it is another message. */
function valuesOf(template: string, stored: string): Record<string, string> | null {
  const parts = template.split(/\{(\w+)\}/);
  const pattern = parts.map((part, index) => (index % 2 === 0 ? escape(part) : "(.*?)")).join("");
  const match = new RegExp(`^${pattern}$`, "s").exec(stored);
  return match && Object.fromEntries(match.slice(1).map((value, index) => [parts[index * 2 + 1], value]));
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
