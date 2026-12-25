import { render } from "@testing-library/react";
import type { Language, Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { ReactElement } from "react";
import { errorText, type ErrorMessage } from "./error-text";

type PlainKey = Extract<ErrorMessage, string>;

/** The words a server action answers with in a Burmese app that bills clients. */
export const worded = (key: PlainKey) => errorText(key, { language: "my", term: "client" });

export function renderIn(language: Language, ui: ReactElement, term: Term = "client") {
  return render(ui, {
    wrapper: ({ children }) => (
      <LocaleProvider language={language} term={term}>
        {children}
      </LocaleProvider>
    ),
  });
}

/** Codes and symbols that stay in Latin letters in Burmese. */
const UNTRANSLATED = /\b(PDF|USD|SGD|EUR|INV-\d+)\b/g;
const ATTRIBUTES = ["aria-label", "placeholder", "title", "alt", "data-label"];

/** The text and accessible names on screen that still have English words, without the given user data. */
export function englishLeft(data: readonly string[] = []): string[] {
  const texts: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    texts.push(String(walker.currentNode.textContent));
  }
  for (const element of document.body.querySelectorAll("*")) {
    texts.push(...ATTRIBUTES.map((name) => element.getAttribute(name) ?? ""));
  }
  return texts
    .map((text) => data.reduce((left, value) => left.replaceAll(value, ""), text).replace(UNTRANSLATED, ""))
    .filter((text) => /[A-Za-z]{2,}/.test(text));
}
