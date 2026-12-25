import { Montserrat } from "next/font/google";
import type { ReactNode } from "react";
import { LocaleProvider } from "./i18n/client";
import { getLanguage } from "./i18n/server";
import type { Term } from "./i18n/terms";

const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
});

/**
 * Shared <html>/<body> for every app's root layout; loads Montserrat once (DESIGN.md Typography).
 * The server sets the chosen language, and `term` is what this app calls the people it bills.
 * The class must not depend on the language: React would drop the theme's `dark` class.
 */
export async function RootDocument({ term, children }: Readonly<{ term: Term; children: ReactNode }>) {
  const language = await getLanguage();
  return (
    <html lang={language} className={montserrat.variable} suppressHydrationWarning>
      <body>
        <LocaleProvider language={language} term={term}>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
