import {
  THEME_COOKIE,
  THEME_SCRIPT,
  applyTheme,
  parsePreference,
  readPreference,
  resolveTheme,
  serializePreference,
} from "./theme";

describe("parsePreference", () => {
  it.each([
    ["light", "light"],
    ["dark", "dark"],
    ["system", "system"],
    ["neon", "system"],
    ["", "system"],
    [null, "system"],
    [undefined, "system"],
  ])("maps %s to %s", (value, expected) => {
    expect(parsePreference(value)).toBe(expected);
  });
});

describe("resolveTheme", () => {
  it.each([
    ["system", true, "dark"],
    ["system", false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
  ] as const)("resolves %s (system dark: %s) to %s", (preference, systemDark, expected) => {
    expect(resolveTheme(preference, systemDark)).toBe(expected);
  });
});

describe("cookie persistence", () => {
  it("round-trips a choice through the cookie string", () => {
    const cookie = serializePreference("dark");
    expect(cookie).toContain(`${THEME_COOKIE}=dark`);
    expect(cookie).toContain("path=/");
    expect(cookie).toContain("SameSite=Lax");
    expect(readPreference(`a=1; ${cookie.split(";")[0]}; b=2`)).toBe("dark");
  });

  it("reads System when the cookie is absent or invalid", () => {
    expect(readPreference("")).toBe("system");
    expect(readPreference("a=1; other-ib-theme=dark")).toBe("system");
    expect(readPreference(`${THEME_COOKIE}=rainbow`)).toBe("system");
  });
});

describe("applyTheme", () => {
  it("sets data-theme and toggles the dark class", () => {
    const root = document.createElement("html");
    applyTheme(root, "dark");
    expect(root.dataset.theme).toBe("dark");
    expect(root.classList.contains("dark")).toBe(true);
    applyTheme(root, "light");
    expect(root.dataset.theme).toBe("light");
    expect(root.classList.contains("dark")).toBe(false);
  });
});

describe("THEME_SCRIPT (runs before first paint)", () => {
  const run = (cookie: string, systemDark: boolean) => {
    document.cookie = `${THEME_COOKIE}=; max-age=0; path=/`;
    if (cookie) document.cookie = cookie;
    window.matchMedia = ((query: string) => ({
      matches: systemDark && query.includes("dark"),
    })) as typeof window.matchMedia;
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.classList.remove("dark");
    new Function(THEME_SCRIPT)();
    return [
      document.documentElement.dataset.theme,
      document.documentElement.classList.contains("dark"),
    ];
  };

  it.each([
    ["", true, "dark", true],
    ["", false, "light", false],
    [`${THEME_COOKIE}=light`, true, "light", false],
    [`${THEME_COOKIE}=dark`, false, "dark", true],
    [`${THEME_COOKIE}=system`, true, "dark", true],
    [`${THEME_COOKIE}=bogus`, false, "light", false],
  ])("cookie %j with system dark %s gives %s", (cookie, systemDark, theme, dark) => {
    expect(run(cookie, systemDark)).toEqual([theme, dark]);
  });

  it("never throws when the page cannot read the media query", () => {
    window.matchMedia = (() => {
      throw new Error("blocked");
    }) as typeof window.matchMedia;
    expect(() => new Function(THEME_SCRIPT)()).not.toThrow();
  });
});
