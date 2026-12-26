"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_LANGUAGE, type Language } from "./language";
import type { Term } from "./terms";
import { translator, type Catalog, type Translate } from "./translate";

type ClientLocale = Readonly<{ language: Language; term: Term }>;

/** Outside `RootDocument`, as in a component test, a component renders in English. */
const LocaleContext = createContext<ClientLocale>({ language: DEFAULT_LANGUAGE, term: "customer" });

/** Hands the server's choice to client components. Only the language and the term cross the boundary. */
export function LocaleProvider({ language, term, children }: ClientLocale & Readonly<{ children: ReactNode }>) {
  const locale = useMemo(() => ({ language, term }), [language, term]);
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): ClientLocale {
  return useContext(LocaleContext);
}

/**
 * The messages of a catalog in the current locale. Keep each catalog small and next to the
 * component that uses it, because a client component ships every message of the catalog it imports.
 */
export function useMessages<E extends Readonly<Record<string, string>>>(catalog: Catalog<E>): Translate<E> {
  return translator(catalog, useLocale());
}
