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
import { GlassSurface } from "./glass-surface";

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
 * System / Light / Dark choice for the left nav, a liquid glass Toggle Group. `@liqui-design/glass`
 * ships only `LiquiGlass`, so the group is that surface around native radios: arrow keys, focus,
 * and the selected state work without extra ARIA. It has no visible label, only `aria-label`.
 * The pre-paint script has already set the theme.
 */
export function ThemeToggle() {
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
    <GlassSurface
      tone="clear"
      className="ib-toggle-group"
      contentClassName="ib-toggle-group__content"
      radius={22}
      refraction={45}
      bezel={11}
    >
      <div role="radiogroup" aria-label="Theme" className="ib-toggle-group__items">
        {THEME_OPTIONS.map((option) => (
          <label key={option.value} className="ib-toggle-group__item">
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
    </GlassSurface>
  );
}
