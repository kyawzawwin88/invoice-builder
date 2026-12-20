import { linkUrl, trimTrailingSlashes } from "./config";

describe("linkUrl", () => {
  it("uses the app's own base URL before the shared one, and trims slashes", () => {
    const env = { PORTAL_BASE_URL: "http://shared.test/", PORTAL_BASE_URL_SMALL_BUSINESS: "http://sb.test//" };
    expect(linkUrl("small-business", "a b", env)).toBe("http://sb.test/portal/login/a%20b");
    expect(linkUrl("freelancers", "t", env)).toBe("http://shared.test/portal/login/t");
  });

  it("fails naming only the variable when no base URL is set", () => {
    expect(() => linkUrl("freelancers", "secret-token", {})).toThrow("PORTAL_BASE_URL");
    expect(() => linkUrl("freelancers", "secret-token", {})).not.toThrow(/secret-token/);
  });
});

describe("trimTrailingSlashes", () => {
  it.each(["", "/", "////", "a", "a/", "a//", "a/b", "a/b///", "//a//b//", "http://x.test///", "/a", "a /"])(
    "strips the same trailing slashes as /\\/+$/ for %j",
    (value) => {
      expect(trimTrailingSlashes(value)).toBe(value.replace(/\/+$/, ""));
    },
  );

  it("stays fast on a long run of slashes followed by another character", () => {
    const value = `${"/".repeat(200_000)}x`;
    const started = Date.now();
    expect(trimTrailingSlashes(value)).toBe(value);
    expect(Date.now() - started).toBeLessThan(500);
  });
});
