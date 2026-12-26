import { css, rule } from "./styles-test-helpers";

const media = (query: string) =>
  [...css.matchAll(/@media \(([^)]*)\) \{([\s\S]*?)\n\}/g)]
    .filter(([, found]) => found === query)
    .map(([, , body]) => body)
    .join("\n");

describe("default liqui theme", () => {
  it("loads the library's tokens and overrides none of them outside reduced transparency", () => {
    expect(css).toContain('@import "@liqui-design/glass/tokens.css"');
    const rest = css.replace(/@media \(prefers-reduced-transparency: reduce\) \{[\s\S]*?\n\}/, "");
    expect(rest).not.toMatch(/--lq-[\w-]+:/);
  });

  it("styles no form control and adds no blur of its own: the components own both", () => {
    expect(css).not.toMatch(/(input|select|textarea)[^,{]*:focus/);
    expect(css).not.toMatch(/backdrop-filter:(?! none)/);
  });

  it("scans only this package for utilities", () => {
    expect(css).toContain('@import "tailwindcss" source(none)');
  });

  it("follows the reduced transparency and reduced motion preferences", () => {
    expect(media("prefers-reduced-transparency: reduce")).toContain("--lq-tint: #ffffff");
    expect(media("prefers-reduced-motion: reduce")).toContain("transition-duration: 0.01ms");
  });
});

describe("dark-mode content panel", () => {
  const dark = ":is([data-theme='dark'], .dark)";

  it("tints the whole content area with the canvas colour", () => {
    expect(rule(`${dark} .ib-content-inner`)).toContain("color-mix(in srgb, var(--ib-canvas) 25%, transparent)");
    expect(rule("\n.ib-content-inner")).toContain("flex: 1 1 auto");
  });

  it("drops the light control fill from lists and details in dark mode", () => {
    expect(rule(`${dark} :is(.ib-list-table, .ib-details, .ib-totals, .ib-empty)`)).toContain("background: none");
  });

  it("leaves light mode on the default glass", () => {
    expect(rule("\n.ib-content-inner")).not.toContain("background");
  });
});

describe("status badges", () => {
  it.each([
    ["success", "#176244", "#e9f6ef"],
    ["warning", "#80510c", "#fff4db"],
    ["critical", "#9b2637", "#fcecef"],
  ])("uses the DESIGN.md %s colors", (tone, color, background) => {
    expect(rule(`.ib-badge--${tone}`)).toContain(`color: ${color}`);
    expect(rule(`.ib-badge--${tone}`)).toContain(`background: ${background}`);
  });
});

describe("admin-panel shell layout (issue #78)", () => {
  it("makes the body a nav column plus a fluid main column", () => {
    expect(rule(".ib-body")).toContain("grid-template-columns: 256px minmax(0, 1fr)");
    expect(rule(".ib-main")).toContain("min-height: 100dvh");
    expect(rule(".ib-main")).not.toContain("max-width");
  });

  it("fixes the nav to the full viewport height so main never renders under it", () => {
    expect(rule(".ib-nav")).toContain("position: sticky");
    expect(rule(".ib-nav")).toContain("height: calc(100dvh - 32px)");
    expect(rule(".ib-nav")).toContain("overflow-y: auto");
  });

  it("pins the Theme toggle and Logout to the bottom of the nav column (issues #117, #203)", () => {
    expect(rule(".ib-sidenav")).toContain("flex: 1");
    expect(rule(".ib-sidenav-theme,\n.ib-nav-bottom")).toContain("margin-top: auto");
  });

  it("stacks the nav above main as a static auto-height block below 768px", () => {
    const small = media("max-width: 767px");
    expect(rule(".ib-body", small)).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(".ib-nav", small)).toContain("position: static");
    expect(rule(".ib-nav", small)).toContain("height: auto");
  });
});

describe("app selection tiles", () => {
  it("lays tiles out in 3 equal columns with 2 and 1 column fallbacks", () => {
    expect(rule(".ib-app-grid")).toContain("repeat(3, minmax(0, 1fr))");
    expect(rule(".ib-app-grid", media("max-width: 1023px"))).toContain("repeat(2, minmax(0, 1fr))");
    expect(rule(".ib-app-grid", media("max-width: 640px"))).toContain("grid-template-columns: minmax(0, 1fr)");
  });

  it("fades every disabled tile but the chosen one and keeps hover off them", () => {
    expect(rule('.ib-app-tile:disabled:not([aria-busy="true"])')).toContain("opacity: 0.5");
    expect(rule(".ib-app-tile:hover:not(:disabled)")).toContain("background");
  });

  it("gives the chooser the wide content width while ordinary forms stay narrow", () => {
    expect(rule(".ib-main form.ib-app-selection")).toContain("max-width: 960px");
    expect(rule(":is(.ib-main, .ib-drawer) form:not(.ib-search)")).toContain("max-width: 560px");
  });
});

describe("invoice form", () => {
  it("is wider than other forms and adapts to its own width", () => {
    expect(rule(".ib-main form.ib-invoice-form")).toContain("max-width: 960px");
    expect(rule(".ib-main form.ib-invoice-form")).toContain("container-type: inline-size");
  });

  it("keeps the grey focus ring on text and icon buttons", () => {
    expect(rule(":is(.ib-text-button, .ib-icon-button):focus-visible")).toContain("var(--ib-field-focus)");
  });
});

describe("drawer", () => {
  it("leaves the backdrop filter to the drawer, so its fields never draw blank", () => {
    const nested = ".ib-drawer .liqui-glass > :is(.liqui-glass__backdrop, .liqui-glass__refract)";
    expect(rule(nested)).toContain("backdrop-filter: none !important");
  });
});

describe("tables", () => {
  const narrow = media("max-width: 640px");

  it("scrolls wide tables inside the body instead of clipping them", () => {
    expect(rule(".ib-list-table__body")).toContain("overflow-x: auto");
  });

  it("keeps the header row visible as a sort bar on narrow screens", () => {
    expect(rule(".ib-table thead", narrow)).toBe("");
    expect(rule(".ib-table thead tr:has(.ib-th-sort)", narrow)).toContain("display: flex");
    expect(rule(".ib-table thead tr:has(.ib-th-sort)::before", narrow)).toContain('content: "Sort by"');
  });

  it("clips only headers without a sort link", () => {
    for (const selector of [".ib-table thead:not(:has(.ib-th-sort))", ".ib-table thead th:not(:has(.ib-th-sort))"]) {
      expect(rule(selector, narrow)).toContain("clip-path: inset(50%)");
    }
  });

  it("wraps the list actions instead of widening the page", () => {
    expect(rule('.ib-list-table__actions [role="toolbar"] > *')).toContain("flex-wrap: wrap");
  });

  it("sizes a card's h2 title like its h1 title", () => {
    expect(rule(".ib-list-table__head h1,\n.ib-list-table__head h2")).toContain("margin: 0");
  });

  it("gives each sort link a touch-sized target", () => {
    expect(rule(".ib-table thead .ib-th-sort", narrow)).toContain("min-height: 44px");
  });
});

describe("centered sign-in panel", () => {
  it("overrides the content flex growth with higher specificity so the panel stays centered", () => {
    expect(rule(".ib-content.ib-centered-panel")).toContain("flex: 0 1 auto");
    expect(rule(".ib-centered-main")).toContain("justify-content: center");
    expect(rule(".ib-centered-main")).toContain("align-items: center");
  });

  it("caps the sign-in panel at 28rem and lets only the wide one grow", () => {
    expect(rule(".ib-content.ib-centered-panel")).toContain("width: min(100%, 28rem)");
    expect(rule(".ib-content.ib-centered-panel--wide")).toContain("width: min(100%, 64rem)");
    expect(css.indexOf(".ib-content.ib-centered-panel--wide {")).toBeGreaterThan(css.indexOf(".ib-content.ib-centered-panel {"));
  });

  it("keeps the centered main at full viewport height on small screens", () => {
    const small = css.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(small).toContain(".ib-body .ib-main {");
    expect(small).not.toMatch(/(^|\n)\s*\.ib-main \{/);
  });
});

describe("Burmese text", () => {
  it("names the Myanmar font only for a Burmese page, so English pages never download it", () => {
    expect(css.match(/var\(--font-myanmar\)/g)).toHaveLength(1);
    expect(rule("html:lang(my) body")).toContain("var(--font-myanmar)");
  });
});
