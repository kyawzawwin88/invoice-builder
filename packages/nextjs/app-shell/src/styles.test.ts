import { css, rule } from "./styles-test-helpers";

describe("shared form styles", () => {
  it.each([
    ["styled fields", ":is(input, select, textarea)"],
    ["styled labels", "form:not(.ib-search), .ib-form-fields)) label"],
    ["styled primary button", "form:not(.ib-search), .ib-form-fields)) button"],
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
    ["current item", '.ib-glass-button[data-current="true"] .ib-glass-button__control'],
    ["visible focus", ".ib-glass-button__control:focus-visible"],
    ["stacked small screens", "grid-template-columns: minmax(0, 1fr)"],
  ])("covers %s", (_name, selector) => {
    expect(css).toContain(selector);
  });
});

describe("logout placement (issues #117, #203)", () => {
  it("pins the Theme toggle and Logout to the bottom of the nav column", () => {
    expect(rule(".ib-sidenav-theme")).toContain("margin: auto 0 0");
    expect(rule(".ib-sidenav-logout")).not.toContain("margin: auto");
    expect(rule(".ib-nav-bottom")).toContain("margin: auto 0 0");
    expect(rule(".ib-sidenav")).toContain("flex: 1");
  });

  it("colours the avatar with a token only", () => {
    expect(rule(".ib-avatar")).toContain("var(--lq-text)");
  });
});

describe("admin-panel shell layout (issue #78)", () => {
  it("makes the body a nav column plus a fluid main column", () => {
    expect(rule(".ib-body")).toContain("grid-template-columns: calc(240px + var(--ib-nav-inset)) minmax(0, 1fr)");
  });

  it("fixes the nav to the full viewport height so main never renders under it", () => {
    const nav = rule(".ib-nav");
    expect(nav).toContain("position: sticky");
    expect(nav).toContain("top: var(--ib-nav-inset)");
    expect(nav).toContain("height: calc(100vh - 2 * var(--ib-nav-inset))");
    expect(nav).toContain("height: calc(100dvh - 2 * var(--ib-nav-inset))");
    expect(nav).toContain("overflow-y: auto");
  });

  it("lets main fill the remaining width and full height with no shell max-width", () => {
    const main = rule(".ib-main");
    expect(main).toContain("min-height: 100dvh");
    expect(main).not.toContain("max-width");
    expect(main).not.toContain("margin");
  });

  it("floats the nav 16 px from the edges with a 32 px radius and keeps the control border token", () => {
    expect(rule(".ib-nav")).toContain("margin: var(--ib-nav-inset) 0 var(--ib-nav-inset) var(--ib-nav-inset)");
    expect(rule(".ib-nav")).toContain("border-radius: calc(var(--ib-radius-nav) * var(--lq-corner-k, 1))");
    expect(css).toContain("--ib-nav-inset: 16px");
    expect(css).toContain("--ib-radius-nav: 32px");
    expect(css).toContain("--ib-control-border: var(--lq-rim-hi)");
  });
});

describe("admin-panel shell nav surface (issue #78)", () => {
  it("fills the nav once, on its glass surface, so no second pane shows inside it", () => {
    expect(rule(".ib-nav-glass")).toContain("background: var(--lq-tint)");
    expect(rule(".ib-nav-inner")).not.toMatch(/background|backdrop-filter/);
  });

  it("stretches the nav content to the full column so Logout sits at the bottom", () => {
    expect(rule(".ib-nav-glass")).toContain("display: flex");
    expect(rule(".ib-nav-inner")).toContain("flex: 1");
    expect(rule(".ib-sidenav-theme")).toContain("margin: auto 0 0");
  });

  it("keeps the glass layers and rounded corners of the nav in both themes so the image shows through", () => {
    expect(css).not.toContain(".ib-nav-glass > :is(");
    expect(css).not.toMatch(/\.ib-nav-glass \{[^}]*border-radius: 0/);
  });
});

describe("admin-panel shell on small screens (issue #78)", () => {
  const small = /@media \(max-width: 767px\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";

  it("stacks the nav above main as a static auto-height block below 768px", () => {
    expect(small).toContain("grid-template-columns: minmax(0, 1fr)");
    const nav = rule(".ib-nav", small);
    expect(nav).toContain("position: static");
    expect(nav).toContain("height: auto");
    expect(nav).toContain("margin: var(--ib-nav-inset)");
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
    expect(tile).toContain("border-radius: var(--ib-radius-panel)");
    expect(css).toContain(".ib-app-tile:focus-visible");
  });
});

describe("liquid glass tokens (issues #71, #86)", () => {
  // One merged :root / dark rule holds the liquid glass tokens first, then the app aliases (issue #133).
  const flat = css.replace(/\s+/g, " ");

  it("defines the light tokens verbatim on :root", () => {
    expect(flat).toContain(
      ":root { color-scheme: light; --lq-text: rgba(20, 20, 26, 0.92); --lq-text-dim: rgba(20, 20, 26, 0.7); --lq-tint: rgba(255, 255, 255, 0.42); --lq-tint-deep: rgba(255, 255, 255, 0.18); --lq-rim-hi: rgba(20, 20, 26, 0.48); --lq-rim-lo: rgba(20, 20, 26, 0.14); --lq-shadow: 0 24px 60px rgba(20, 20, 26, 0.18), 0 4px 14px rgba(20, 20, 26, 0.1); --lq-highlight: rgba(20, 20, 26, 0.08); --lq-selected: rgba(138, 90, 0, 0.16); --lq-selected-nav: rgba(255, 255, 255, 0.62); --lq-edge: inset 0 1px 0 rgba(255, 255, 255, 0.9); --ib-scrim: rgba(20, 20, 26, 0.4); --lq-accent: #8a5a00; --ib-canvas:",
    );
  });

  it("defines the dark tokens verbatim", () => {
    expect(flat).toContain(
      "[data-theme='dark'], .dark { color-scheme: dark; --lq-text: rgba(255, 255, 255, 0.92); --lq-text-dim: rgba(255, 255, 255, 0.68); --lq-tint: rgba(22, 32, 33, 0.46); --lq-tint-deep: rgba(255, 255, 255, 0.06); --lq-rim-hi: rgba(255, 255, 255, 0.42); --lq-rim-lo: rgba(255, 255, 255, 0.08); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 4px 14px rgba(0, 0, 0, 0.45); --lq-highlight: rgba(255, 255, 255, 0.12); --lq-selected: rgba(229, 192, 123, 0.24); --lq-selected-nav: rgba(229, 192, 123, 0.24); --lq-edge: inset 0 1px 0 rgba(255, 255, 255, 0.16); --ib-scrim: rgba(0, 0, 0, 0.6); --lq-accent: #e5c07b; --ib-canvas:",
    );
  });

  it("maps primary actions, links and focus rings to the accent", () => {
    expect(css).toContain("--ib-primary: var(--lq-accent)");
    expect(css).toContain("outline: 3px solid var(--ib-primary)");
  });

  it("keeps accent button text readable in both themes", () => {
    expect(css).toContain("--ib-on-primary: #ffffff");
    expect(css).toContain("--ib-on-primary: #14141a");
    expect(css).not.toContain("color: #ffffff");
  });

  it("declares no backdrop blur of its own: GlassSurface owns the optics (issue #148)", () => {
    expect(css).not.toContain("--ib-blur-");
    expect(css).not.toMatch(/backdrop-filter: blur\([^)]*\)[^)]*;/);
  });
});

describe("list table styles", () => {
  it("bounds the container with a visible border and compact rows", () => {
    expect(css).toMatch(/\.ib-list-table \{[^}]*border: 1px solid var\(--lq-rim-lo\)/);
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

describe("sortable header on narrow screens", () => {
  const narrow = /@media \(max-width: 640px\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";

  it("keeps the header row visible as a sort bar instead of clipping the whole thead", () => {
    expect(rule(".ib-table thead", narrow)).toBe("");
    expect(rule(".ib-table thead tr:has(.ib-th-sort)", narrow)).toContain("display: flex");
    expect(rule(".ib-table thead tr:has(.ib-th-sort)::before", narrow)).toContain('content: "Sort by"');
    expect(rule(".ib-table thead tr", narrow)).toBe("");
    expect(rule(".ib-table thead tr::before", narrow)).toBe("");
  });

  it("keeps the thead of a table without sort links clipped", () => {
    expect(rule(".ib-table thead:not(:has(.ib-th-sort))", narrow)).toContain("clip-path: inset(50%)");
  });

  it("clips only the headers that have no sort link", () => {
    expect(rule(".ib-table thead th:not(:has(.ib-th-sort))", narrow)).toContain("clip-path: inset(50%)");
  });

  it("gives each sort link a touch-sized target", () => {
    expect(rule(".ib-table thead .ib-th-sort", narrow)).toContain("min-height: 44px");
  });
});
