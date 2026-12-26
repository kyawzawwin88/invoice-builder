import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE, LANGUAGE_COOKIE_OPTIONS, parseLanguage } from "./language";
import * as api from "./index";

describe("language", () => {
  it.each([
    ["en", "en"],
    ["my", "my"],
    ["fr", "en"],
    ["MY", "en"],
    ["", "en"],
    [undefined, "en"],
    [null, "en"],
  ])("parses %s as %s", (value, expected) => {
    expect(parseLanguage(value)).toBe(expected);
  });

  it("keeps the choice for a year on every path, like ib-theme", () => {
    expect(LANGUAGE_COOKIE).toBe("ib-lang");
    expect(LANGUAGE_COOKIE_OPTIONS).toEqual({ path: "/", maxAge: 31536000, sameSite: "lax" });
    expect(DEFAULT_LANGUAGE).toBe("en");
  });

  it("exports the shared helpers", () => {
    expect(api.parseLanguage).toBe(parseLanguage);
    expect(api.translator).toBeTypeOf("function");
    expect(api.defineMessages).toBeTypeOf("function");
    expect(api.formatDate).toBeTypeOf("function");
    expect(api.TERMS.en.client.Terms).toBe("Clients");
  });
});
