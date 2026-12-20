"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  DARK_QUERY,
  THEME_OPTIONS,
  applyTheme,
  readPreference,
  resolveTheme,
  serializePreference,
  type ThemePreference,
} from "./theme";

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
 * System / Light / Dark choice for the left nav. A native radio group, so arrow keys, focus, and
 * the selected state work without extra ARIA. The pre-paint script has already set the theme.
 */
export function ThemeToggle() {
  // The server and the first client render show System; the stored cookie value follows.
  const preference = useSyncExternalStore(subscribe, readStored, readServer);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const apply = () =>
      applyTheme(document.documentElement, resolveTheme(readStored(), query.matches));
    apply();
    if (preference !== "system") return;
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [preference]);

  return (
    <fieldset className="ib-theme">
      <legend className="ib-theme-legend">Theme</legend>
      <div className="ib-theme-options">
        {THEME_OPTIONS.map((option) => (
          <label key={option.value} className="ib-theme-option">
            <input
              type="radio"
              name="ib-theme"
              value={option.value}
              checked={preference === option.value}
              onChange={() => {
                document.cookie = serializePreference(option.value);
                listeners.forEach((listener) => listener());
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
