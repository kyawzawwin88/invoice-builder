import { render } from "@testing-library/react";
import type { Language, Locale, Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { ReactNode } from "react";

/** The props of server views: English for a customer app, and Burmese for a client app. */
export const EN: Required<Locale> = { language: "en", term: "customer" };
export const MY: Required<Locale> = { language: "my", term: "client" };

/** Renders a view as an app with this language and term would; Burmese and "client" by default. */
export function renderIn(ui: ReactNode, language: Language = "my", term: Term = "client") {
  return render(
    <LocaleProvider language={language} term={term}>
      {ui}
    </LocaleProvider>,
  );
}
