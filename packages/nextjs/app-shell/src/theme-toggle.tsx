"use client";

import { useMessages } from "./i18n/client";
import { THEME_MESSAGES } from "./messages/theme";
import { useEffect, useSyncExternalStore } from "react";
import {
  DARK_QUERY,
  THEME_PREFERENCES,
  applyTheme,
  readPreference,
  resolveTheme,
  serializePreference,
  type ThemePreference,
} from "./theme";
import { Toggle } from "./liqui/toggle";
import { ToggleGroup } from "./liqui/toggle-group";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const readStored = () => readPreference(document.cookie);
const readServer = (): ThemePreference => "system";

/**
 * System / Light / Dark choice for the left nav, the default liqui Toggle Group. It has no visible
 * label, only `aria-label`. The pre-paint script has already set the theme.
 */
export function ThemeToggle() {
  const t = useMessages(THEME_MESSAGES);
  // The server and the first client render show System; the stored cookie value follows.
  const preference = useSyncExternalStore(subscribe, readStored, readServer);

  useEffect(() => {
    const query = globalThis.matchMedia(DARK_QUERY);
    const apply = () =>
      applyTheme(document.documentElement, resolveTheme(readStored(), query.matches));
    apply();
    if (preference !== "system") return;
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [preference]);

  return (
    <ToggleGroup
      aria-label={t("label")}
      className="w-full"
      glass={{ contentClassName: "w-full" }}
      value={[preference]}
      onValueChange={([next]) => {
        // Pressing the selected theme again would clear it; one theme is always on.
        if (next === undefined) return;
        document.cookie = serializePreference(next as ThemePreference);
        listeners.forEach((listener) => listener());
      }}
    >
      {THEME_PREFERENCES.map((option) => (
        <Toggle key={option} value={option} className="flex-1">
          {t(option)}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
