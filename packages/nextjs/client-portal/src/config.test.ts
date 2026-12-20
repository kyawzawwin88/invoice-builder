import { linkUrl } from "./config";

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
