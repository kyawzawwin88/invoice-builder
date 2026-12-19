import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

describe("shared form styles", () => {
  it.each([
    ["styled fields", ":is(input, select, textarea)"],
    ["styled labels", "form:not(.ib-search)) label"],
    ["styled primary button", "form:not(.ib-search)) button"],
    ["visible field focus", ":is(input, select, textarea):focus-visible"],
    ["visible button focus", "button:focus-visible"],
    ["error text", '[role="alert"]'],
  ])("covers %s for every form in the app shell", (_name, selector) => {
    expect(css).toContain(selector);
  });
});

describe("customer detail styles", () => {
  it.each(["neutral", "success", "warning", "critical"])("styles the %s status badge", (tone) => {
    expect(css).toContain(`.ib-badge--${tone}`);
  });

  it.each([
    ["success", "#176244", "#e9f6ef"],
    ["warning", "#80510c", "#fff4db"],
    ["critical", "#9b2637", "#fcecef"],
  ])("uses the DESIGN.md %s colors", (tone, color, background) => {
    const rule = new RegExp(`\\.ib-badge--${tone} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    expect(rule).toContain(color);
    expect(rule).toContain(background);
  });
});

describe("side navigation styles", () => {
  it.each([
    ["wide layout column", ".ib-body--with-nav {"],
    ["current item", '.ib-sidenav-link[aria-current="page"]'],
    ["visible focus", ".ib-sidenav-link:focus-visible"],
    ["stacked small screens", "grid-template-columns: minmax(0, 1fr)"],
  ])("covers %s", (_name, selector) => {
    expect(css).toContain(selector);
  });
});

describe("main content width", () => {
  const rule = (selector: string) =>
    new RegExp(`${selector.replace(/[.>]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";

  it("keeps the centered reading cap without side nav", () => {
    const base = rule(".ib-main");
    expect(base).toContain("max-width: 960px");
    expect(base).toContain("margin: 0 auto");
  });

  it("fills the content track beside the side nav", () => {
    const withNav = rule(".ib-body--with-nav > .ib-main");
    expect(withNav).toContain("max-width: none");
    expect(withNav).toContain("margin: 0;");
    expect(withNav).not.toContain("auto");
  });
});

describe("app selection tiles", () => {
  it("lays tiles out in 3 equal columns with 2 and 1 column fallbacks", () => {
    expect(css).toMatch(/\.ib-app-grid \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/@media \(max-width: 1023px\) \{\s*\.ib-app-grid \{[^}]*repeat\(2,/);
    expect(css).toMatch(/@media \(max-width: 640px\) \{\s*\.ib-app-grid \{[^}]*minmax\(0, 1fr\);/);
  });

  it("gives the chooser the wide content width while ordinary forms stay narrow", () => {
    expect(/\.ib-app-selection \{([^}]*)\}/.exec(css)?.[1]).toContain("max-width: 960px");
    const generic = /:where\(\.ib-main form:not\(\.ib-search\)\) \{([^}]*)\}/.exec(css)?.[1];
    expect(generic).toContain("max-width: 560px");
  });

  it("makes tiles large cards with a visible focus ring", () => {
    const tile = /\.ib-app-tile \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(tile).toContain("min-height: 160px");
    expect(tile).toContain("padding: 24px");
    expect(tile).toContain("border-radius: 12px");
    expect(css).toContain(".ib-app-tile:focus-visible");
  });
});
