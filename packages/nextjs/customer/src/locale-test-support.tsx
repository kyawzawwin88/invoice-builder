import { render } from "@testing-library/react";
import type { Language, Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { ReactNode } from "react";

/** Renders a view as an app with this language and term would; Burmese and "client" by default. */
export function renderIn(ui: ReactNode, language: Language = "my", term: Term = "client") {
  return render(
    <LocaleProvider language={language} term={term}>
      {ui}
    </LocaleProvider>,
  );
}
