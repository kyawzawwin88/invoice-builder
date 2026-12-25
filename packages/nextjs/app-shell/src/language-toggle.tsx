"use client";

import { useTransition } from "react";
import { setLanguage } from "./i18n/actions";
import { useLocale, useMessages } from "./i18n/client";
import type { Language } from "./i18n/language";
import { Toggle } from "./liqui/toggle";
import { ToggleGroup } from "./liqui/toggle-group";
import { LANGUAGE_MESSAGES } from "./messages/language";

/** Each language is named in itself, so a reader can find theirs whatever the page is in. */
const OPTIONS: ReadonlyArray<{ value: Language; label: string }> = [
  { value: "en", label: "English" },
  { value: "my", label: "မြန်မာ" },
];

/** English / Burmese choice, the default liqui Toggle Group beside the Theme toggle. */
export function LanguageToggle() {
  const { language } = useLocale();
  const t = useMessages(LANGUAGE_MESSAGES);
  const [pending, startChange] = useTransition();

  return (
    <ToggleGroup
      aria-label={t("label")}
      aria-busy={pending}
      className="w-full"
      glass={{ contentClassName: "w-full" }}
      value={[language]}
      onValueChange={([next]) => {
        // Pressing the selected language again would clear it; one language is always on.
        if (next === undefined) return;
        startChange(() => setLanguage(next as string));
      }}
    >
      {OPTIONS.map((option) => (
        <Toggle key={option.value} value={option.value} lang={option.value} className="flex-1">
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
