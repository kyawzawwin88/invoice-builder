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

const rule = (selector: string, source = css) =>
  new RegExp(`${selector.replace(/[.>]/g, "\\$&")} \\{([^}]*)\\}`).exec(source)?.[1] ?? "";

describe("side navigation styles", () => {
  it.each([
    ["current item", '.ib-sidenav-link[aria-current="page"]'],
    ["visible focus", ".ib-sidenav-link:focus-visible"],
    ["stacked small screens", "grid-template-columns: minmax(0, 1fr)"],
  ])("covers %s", (_name, selector) => {
    expect(css).toContain(selector);
  });
});

describe("admin-panel shell layout (issue #78)", () => {
  const small = /@media \(max-width: 767px\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";

  it("makes the body a nav column plus a fluid main column", () => {
    expect(rule(".ib-body")).toContain("grid-template-columns: 240px minmax(0, 1fr)");
  });

  it("fixes the nav to the full viewport height so main never renders under it", () => {
    const nav = rule(".ib-nav");
    expect(nav).toContain("position: sticky");
    expect(nav).toContain("top: 0");
    expect(nav).toContain("height: 100vh");
    expect(nav).toContain("height: 100dvh");
    expect(nav).toContain("overflow-y: auto");
  });

  it("lets main fill the remaining width and full height with no shell max-width", () => {
    const main = rule(".ib-main");
    expect(main).toContain("min-height: 100dvh");
    expect(main).not.toContain("max-width");
    expect(main).not.toContain("margin");
  });

  it("draws the nav edge with the control border token", () => {
    expect(rule(".ib-nav")).toContain("border-right: 1px solid var(--ib-control-border)");
    expect(css).toContain("--ib-control-border: var(--lq-rim-hi)");
  });

  it("keeps the glass surface in the nav", () => {
    expect(rule(".ib-nav-inner")).toContain("backdrop-filter: blur(24px) saturate(1.4)");
  });

  it("stacks the nav above main as a static auto-height block below 768px", () => {
    expect(small).toContain("grid-template-columns: minmax(0, 1fr)");
    const nav = rule(".ib-nav", small);
    expect(nav).toContain("position: static");
    expect(nav).toContain("height: auto");
    expect(nav).toContain("border-bottom: 1px solid var(--ib-control-border)");
  });

  it("removes the old header styles", () => {
    expect(css).not.toContain(".ib-header");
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

describe("liquid glass tokens (issue #71)", () => {
  it("defines the light tokens verbatim on :root", () => {
    expect(css).toContain(
      ":root { --lq-text: rgba(250, 250, 252, 0.95); --lq-text-dim: rgba(250, 250, 252, 0.55); --lq-tint: rgba(38, 38, 44, 0.55); --lq-tint-deep: rgba(20, 20, 24, 0.3); --lq-rim-hi: rgba(255, 255, 255, 0.34); --lq-rim-lo: rgba(255, 255, 255, 0.1); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 4px 14px rgba(0, 0, 0, 0.3); --lq-highlight: rgba(255, 255, 255, 0.16); --lq-accent: #b07d18; }",
    );
  });

  it("defines the dark tokens verbatim", () => {
    expect(css).toContain(
      "[data-theme='dark'], .dark { --lq-text: rgba(255, 255, 255, 0.85); --lq-text-dim: rgba(255, 255, 255, 0.55); --lq-tint: rgba(16, 16, 20, 0.7); --lq-tint-deep: rgba(8, 8, 11, 0.5); --lq-rim-hi: rgba(255, 255, 255, 0.3); --lq-rim-lo: rgba(255, 255, 255, 0.08); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 4px 14px rgba(0, 0, 0, 0.45); --lq-highlight: rgba(255, 255, 255, 0.18); --lq-accent: #e5c07b; }",
    );
  });

  it("maps primary actions, links and focus rings to the accent", () => {
    expect(css).toContain("--ib-primary: var(--lq-accent)");
    expect(css).toContain("outline: 3px solid var(--ib-primary)");
  });

  it("uses dark text on accent buttons for AA contrast", () => {
    expect(css).toContain("--ib-on-primary: #14141a");
    expect(css).not.toContain("color: #ffffff");
  });

  it("frosts surfaces with a backdrop blur", () => {
    expect(css).toContain("backdrop-filter: blur(24px) saturate(1.4)");
  });
});

describe("list table styles", () => {
  it("bounds the container with a visible border and compact rows", () => {
    expect(css).toMatch(/\.ib-list-table \{[^}]*border: 1px solid var\(--ib-control-border\)/);
    expect(css).toContain(".ib-list-table .ib-table td");
  });

  it("applies compact cell padding only above the narrow breakpoint", () => {
    const wide = /@media \(min-width: 641px\) \{\s*\.ib-list-table \.ib-table th,\s*\.ib-list-table \.ib-table td \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(wide).toContain("padding: 8px 16px");
    // No unconditional compact padding rule that would override the narrow card padding.
    expect(css).not.toMatch(/\n\.ib-list-table \.ib-table td \{[^}]*padding/);
  });

  it("scrolls wide tables inside the body instead of clipping them", () => {
    expect(rule(".ib-list-table__body")).toContain("overflow-x: auto");
  });
});
