import { APPS, APP_LIST, createCatalog, getApp, isAppId } from "./catalog";

describe("catalog", () => {
  it("lists the six apps with fixed ports", () => {
    expect(APP_LIST.map((app) => [app.id, app.port])).toEqual([
      ["freelancers", 3001],
      ["small-business", 3002],
      ["recruitment", 3003],
      ["b2b-services", 3004],
      ["subcontractors", 3005],
      ["cross-border", 3006],
    ]);
  });

  it("defaults base URLs to localhost on the app port", () => {
    const catalog = createCatalog({});
    expect(catalog.recruitment.url).toBe("http://localhost:3003");
    expect(APPS.freelancers.url).toBe("http://localhost:3001");
  });

  it("uses the NEXT_PUBLIC_<APP>_URL override", () => {
    const catalog = createCatalog({
      NEXT_PUBLIC_FREELANCERS_URL: "https://freelancers.example.test",
    });
    expect(catalog.freelancers.url).toBe("https://freelancers.example.test");
    expect(catalog["small-business"].url).toBe("http://localhost:3002");
  });

  it("ignores an empty override", () => {
    expect(createCatalog({ NEXT_PUBLIC_CROSS_BORDER_URL: "" })["cross-border"].url).toBe(
      "http://localhost:3006",
    );
  });

  it("looks an app up by id", () => {
    expect(getApp("b2b-services").useCase).toBe("Milestone-based billing");
  });
});

describe("isAppId", () => {
  it("accepts catalogue ids only", () => {
    expect(isAppId("freelancers")).toBe(true);
    expect(isAppId("toString")).toBe(false);
    expect(isAppId("nope")).toBe(false);
    expect(isAppId(undefined)).toBe(false);
  });
});
