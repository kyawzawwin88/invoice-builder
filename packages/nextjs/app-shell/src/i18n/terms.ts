import type { Language } from "./language";

/** What an app calls the people it bills. Each app passes its own as configuration. */
export type Term = "client" | "customer";

/** `{term}` and `{terms}` are lower case in English; `{Term}` and `{Terms}` start with a capital. */
export type TermPlaceholder = "term" | "terms" | "Term" | "Terms";

type TermForms = Readonly<Record<TermPlaceholder, string>>;

/** Burmese has no letter case, and marks the plural with a suffix. */
const burmese = (word: string): TermForms => ({
  term: word,
  terms: `${word}များ`,
  Term: word,
  Terms: `${word}များ`,
});

export const TERMS: Readonly<Record<Language, Readonly<Record<Term, TermForms>>>> = {
  en: {
    client: { term: "client", terms: "clients", Term: "Client", Terms: "Clients" },
    customer: { term: "customer", terms: "customers", Term: "Customer", Terms: "Customers" },
  },
  my: {
    client: burmese("ကလိုင်းယင့်"),
    customer: burmese("ဖောက်သည်"),
  },
};

export const TERM_PLACEHOLDERS = Object.keys(TERMS.en.client) as readonly TermPlaceholder[];
