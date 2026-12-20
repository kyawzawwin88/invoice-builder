export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_COOKIE = "ib-theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Anything other than a known preference, such as a missing or tampered value, means System. */
export function parsePreference(value: string | null | undefined): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

/** System follows the OS; an explicit choice wins over it. */
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

/** Reads the preference from a `document.cookie` string. */
export function readPreference(cookie: string): ThemePreference {
  const match = new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`).exec(cookie);
  return parsePreference(match?.[1]);
}

/**
 * Cookie string that stores the preference. Cookies ignore ports, so every app on the same host
 * shares the choice when the user switches apps.
 */
export function serializePreference(preference: ThemePreference): string {
  return `${THEME_COOKIE}=${preference}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

/** Marks the document root with the resolved theme: `data-theme` plus the `dark` class. */
export function applyTheme(root: HTMLElement, theme: ResolvedTheme): void {
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme === "dark");
}

/** Inline script that applies the stored or system theme before first paint, so nothing flashes. */
export const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var p=m?m[1]:"system";var d=p==="dark"||(p!=="light"&&window.matchMedia("${DARK_QUERY}").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.classList.toggle("dark",d)}catch(e){}})()`;
