import {
  translator,
  TERMS,
  type Catalog,
  type Language,
  type Term,
  type TermPlaceholder,
  type Translate,
} from "@invoice-builder/nextjs-app-shell/i18n";
import { ERROR_MESSAGES } from "./messages/errors";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The values in `text` when it is this English template, in which the term is always "customer". */
function valuesIn(template: string, text: string): Record<string, string> | undefined {
  // Split on the placeholders, so literal text is at the even positions and names at the odd ones.
  const pattern = template.split(/\{(\w+)\}/).map((part, index) => {
    if (index % 2 === 0) {
      return escape(part);
    }
    return part.toLowerCase().startsWith("term") ? TERMS.en.customer[part as TermPlaceholder] : `(?<${part}>.+?)`;
  });
  const match = new RegExp(`^${pattern.join("")}$`, "s").exec(text);
  return match ? { ...match.groups } : undefined;
}

/**
 * A stored or returned English message in the reader's language and term. It is looked up in this
 * package's messages, then in the app's own; any other text is shown as it is.
 */
export function translateMessage(
  message: string,
  locale: { language: Language; term?: Term },
  appMessages?: Catalog,
): string {
  for (const catalog of [ERROR_MESSAGES, ...(appMessages ? [appMessages] : [])] as Catalog[]) {
    for (const [key, template] of Object.entries(catalog.en)) {
      const values = valuesIn(template, message);
      if (values) {
        const inTerm = { language: locale.language, term: locale.term ?? "customer" };
        const translate = translator(catalog, inTerm) as Translate<Record<string, string>>;
        return (translate as (key: string, values: Record<string, string>) => string)(key, values);
      }
    }
  }
  return message;
}
