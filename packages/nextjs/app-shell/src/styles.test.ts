import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), "src", path), "utf8");
// styles.css is an ordered list of partial imports; inline them to test the effective cascade.
const css = read("styles.css").replace(/@import "\.\/([^"]+)";/g, (_, part: string) => read(part));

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
  new RegExp(`${selector.replace(/[.>()[\]|:]/g, "\\$&")} \\{([^}]*)\\}`).exec(source)?.[1] ?? "";

describe("side navigation styles", () => {
  it.each([
    ["current item", '.ib-glass-button[data-current="true"] .ib-glass-button__control'],
    ["visible focus", ".ib-glass-button__control:focus-visible"],
    ["stacked small screens", "grid-template-columns: minmax(0, 1fr)"],
  ])("covers %s", (_name, selector) => {
    expect(css).toContain(selector);
  });
});

describe("logout placement (issue #117)", () => {
  it("pins Logout to the bottom of the nav column", () => {
    expect(rule(".ib-sidenav-logout")).toContain("margin: auto 0 0");
    expect(rule(".ib-sidenav")).toContain("flex: 1");
  });

  it("colours the avatar with a token only", () => {
    expect(rule(".ib-avatar")).toContain("var(--lq-text)");
  });
});

describe("admin-panel shell layout (issue #78)", () => {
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
});

describe("admin-panel shell nav surface (issue #78)", () => {
  it("keeps the glass surface in the nav", () => {
    expect(rule(".ib-nav-inner")).toContain("backdrop-filter: blur(24px) saturate(1.4)");
  });

  it("paints the nav column, its glass wrapper and inner content with the translucent surface token", () => {
    expect(css).toContain("--ib-nav-surface: var(--ib-surface)");
    expect(css).not.toContain("--ib-nav-surface: #ffffff");
    for (const selector of [".ib-nav", ".ib-nav-glass", ".ib-nav-inner"]) {
      expect(rule(selector)).toContain("background: var(--ib-nav-surface)");
    }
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

describe("liquid glass tokens (issues #71, #86)", () => {
  it("defines the light tokens verbatim on :root", () => {
    expect(css).toContain(
      ":root { color-scheme: light; --lq-text: rgba(20, 20, 26, 0.92); --lq-text-dim: rgba(20, 20, 26, 0.68); --lq-tint: rgba(255, 255, 255, 0.72); --lq-tint-deep: rgba(20, 20, 26, 0.06); --lq-rim-hi: rgba(20, 20, 26, 0.5); --lq-rim-lo: rgba(20, 20, 26, 0.14); --lq-shadow: 0 24px 60px rgba(20, 20, 26, 0.18), 0 4px 14px rgba(20, 20, 26, 0.1); --lq-highlight: rgba(20, 20, 26, 0.08); --lq-accent: #8a5a00; }",
    );
  });

  it("defines the dark tokens verbatim", () => {
    expect(css).toContain(
      "[data-theme='dark'], .dark { color-scheme: dark; --lq-text: rgba(255, 255, 255, 0.85); --lq-text-dim: rgba(255, 255, 255, 0.55); --lq-tint: rgba(16, 16, 20, 0.7); --lq-tint-deep: rgba(8, 8, 11, 0.5); --lq-rim-hi: rgba(255, 255, 255, 0.4); --lq-rim-lo: rgba(255, 255, 255, 0.08); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 4px 14px rgba(0, 0, 0, 0.45); --lq-highlight: rgba(255, 255, 255, 0.18); --lq-accent: #e5c07b; }",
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

describe("theme modes (issue #86)", () => {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  it("uses one neutral canvas per theme and no gradient backdrop", () => {
    const light = /--ib-canvas: (#[0-9a-f]{6});/.exec(css)?.[1] ?? "";
    const dark = /\.dark \{[^}]*--ib-canvas: (#[0-9a-f]{6});/.exec(css)?.[1] ?? "";
    for (const canvas of [light, dark]) {
      expect(canvas).toMatch(/^#([0-9a-f]{2})\1[0-9a-f]{2}$/);
      expect(Math.abs(parseInt(canvas.slice(1, 3), 16) - parseInt(canvas.slice(5, 7), 16))).toBeLessThanOrEqual(4);
    }
    expect(rule("body")).toContain("background: transparent");
    expect(rule("html")).toContain("background-color: var(--ib-canvas)");
    expect(css).not.toContain("gradient");
  });

  it.each([
    ["light link", "#8a5a00", "#f4f4f5", 4.5],
    ["light button", "#ffffff", "#8a5a00", 4.5],
    ["dark link", "#e5c07b", "#111113", 4.5],
    ["dark button", "#14141a", "#e5c07b", 4.5],
    ["light danger", "#b3261e", "#f4f4f5", 4.5],
    ["dark danger", "#ff8f86", "#111113", 4.5],
  ])("keeps AA contrast for %s", (_name, fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it("styles the theme toggle group with selected state and visible focus", () => {
    expect(css).toContain(".ib-toggle-group__item input:checked + span");
    expect(css).toContain(".ib-toggle-group__item input:focus-visible + span");
    expect(css).toContain(".ib-glass-separator");
  });
});

describe("dashboard metric card styles", () => {
  it("draws a 12 px glass box from the theme tokens with a visible focus ring on its metric link", () => {
    const rule = /\.ib-metric-card \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toContain("var(--ib-surface)");
    expect(rule).toContain("var(--ib-control-border)");
    expect(rule).toContain("border-radius: 12px");
    expect(css).toContain(".ib-metric-card__link:focus-visible");
  });
});

describe("nav brand heading styles", () => {
  const rule = /\.ib-brand \{([^}]*)\}/.exec(css)?.[1] ?? "";

  it("is bold, larger than nav links and uses the accent token", () => {
    expect(Number(/font-weight: (\d+)/.exec(rule)?.[1])).toBeGreaterThanOrEqual(700);
    expect(rule).toContain("font-size: 1.5rem");
    expect(rule).toContain("color: var(--ib-primary)");
  });

  it("sits in a brand section separated by a divider", () => {
    expect(/\.ib-brand-section \{([^}]*)\}/.exec(css)?.[1]).toContain("border-bottom");
  });
});

describe("typography", () => {
  it("sets Montserrat first, then the system sans-serif stack, on the body", () => {
    expect(rule("body")).toContain(
      'font-family: var(--font-montserrat), Montserrat, system-ui, -apple-system, "Segoe UI", sans-serif;',
    );
  });

  it("sets the body text to 14px and keeps nav item text at the same size", () => {
    expect(rule("body")).toContain("font-size: 14px;");
    expect(rule(".ib-glass-button__control")).toContain("font-size: 14px;");
  });

  it("makes native controls inherit the body font and drop the old unbundled font", () => {
    expect(css).toContain("button, input, select, textarea { font-family: inherit; }");
    expect(css).not.toMatch(/DM\s?Sans/i);
  });
});

describe("app shell background image (issue #118)", () => {
  const dark = "html:is([data-theme='dark'], .dark)";

  it("makes the body transparent and paints the image on the root instead", () => {
    expect(rule("body")).toContain("background: transparent");
    expect(rule("body")).not.toContain("url(");
  });

  it("shows bg-light.jpg by default and bg-dark.jpg in the dark theme, covering the viewport", () => {
    const light = rule("html");
    expect(light).toContain('background-image: url("../assets/bg-light.jpg")');
    expect(rule(dark)).toContain('background-image: url("../assets/bg-dark.jpg")');
    expect(light).toContain("background-size: cover");
    expect(light).toContain("background-repeat: no-repeat");
    expect(light).toContain("background-attachment: fixed");
    expect(css).not.toContain("bg-dark.jpg\") repeat");
  });

  it("keeps a solid canvas under the image as the loading fallback", () => {
    expect(rule("html")).toContain("background-color: var(--ib-canvas)");
  });

  it("references image files that ship with the package", () => {
    for (const file of ["bg-light.jpg", "bg-dark.jpg"]) {
      expect(statSync(resolve(process.cwd(), "src/assets", file)).size).toBeGreaterThan(0);
    }
  });

  it("drops the image and the translucency for users who prefer reduced transparency", () => {
    const reduced = /@media \(prefers-reduced-transparency: reduce\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";
    expect(reduced).toContain("--ib-surface: #ffffff");
    expect(reduced).toContain("background-image: none");
  });
});

describe("glassmorphism surfaces (issue #118)", () => {
  const alpha = (value: string) => Number(/rgba\([^)]*,\s*([\d.]+)\)/.exec(value)?.[1]);
  const tokens = (source: string) => /--lq-tint: (rgba\([^)]*\))/.exec(source)?.[1] ?? "";

  it("fills light glass from a translucent tint", () => {
    expect(alpha(tokens(css))).toBeLessThan(1);
    expect(css).toContain("--ib-surface: var(--lq-tint)");
  });

  it("fills dark glass with a translucent surface", () => {
    const dark = /\.dark \{[^}]*--ib-surface: (rgba\([^)]*\))/.exec(css)?.[1] ?? "";
    expect(alpha(dark)).toBeGreaterThan(0);
    expect(alpha(dark)).toBeLessThan(1);
  });

  it.each([
    ".ib-nav-inner",
    ".ib-table",
    ".ib-empty",
    ".ib-list-table",
    ".ib-action-toolbar",
    ".ib-metric-card",
    ".ib-app-tile",
  ])("blurs the backdrop behind %s and fills it with the surface token", (selector) => {
    const padded = `\n${css}`;
    const marker = `\n${selector} {`;
    const start = padded.indexOf(marker);
    const end = start === -1 ? -1 : padded.indexOf("}", start + marker.length);
    const own = end === -1 ? "" : padded.slice(start + marker.length, end);
    expect(own).toMatch(/background: var\(--ib-(surface|nav-surface)\)/);
    expect(own).toContain("backdrop-filter: blur(24px) saturate(1.4)");
  });

  it("fills form inputs and the search field with the translucent surface", () => {
    expect(rule(".ib-search input[type=\"search\"]")).toContain("background: var(--ib-surface)");
    expect(css).toMatch(/:is\(input, select, textarea\) \{[^}]*background: var\(--ib-surface\)/);
  });

  it("keeps primary text at AA contrast on the worst-case dark glass over the dark image", () => {
    // Brightest dark-image pixel (about #f7f7f7) under the 0.78 dark surface, against 0.85 white text.
    const mixed = Math.round(0.22 * 247 + 0.78 * 16);
    const text = Math.round(0.85 * 255 + 0.15 * mixed);
    const lum = (v: number) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    expect((lum(text) + 0.05) / (lum(mixed) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("liquid glass form styles (issue #120)", () => {
  it("makes the form a 12 px glass container with a rim border", () => {
    const form = rule(".ib-main form:not(.ib-search)");
    expect(form).toContain("border: 1px solid var(--ib-control-border)");
    expect(form).toContain("border-radius: 12px");
  });

  it("styles the field control with glass tokens, a 44 px height and an accent focus ring", () => {
    const control = rule(".ib-main form .ib-glass-field__control");
    expect(control).toContain("min-height: 44px");
    expect(control).toContain("color: var(--lq-text)");
    expect(control).toContain("background: transparent");
    expect(rule(".ib-main form .ib-glass-field__control:focus-visible")).toContain(
      "3px solid var(--lq-accent)",
    );
  });

  it("marks an invalid field with the danger token and keeps the textarea resizable", () => {
    expect(css).toContain('.ib-glass-field:has(.ib-glass-field__control[aria-invalid="true"])');
    expect(rule('.ib-main form .ib-glass-field:has(.ib-glass-field__control[aria-invalid="true"])')).toContain(
      "var(--ib-danger)",
    );
    expect(rule(".ib-main form textarea.ib-glass-field__control")).toContain("resize: vertical");
  });

  it("styles form buttons as glass buttons with highlight fill", () => {
    expect(rule(".ib-main form .ib-glass-button__control")).toContain("var(--lq-highlight)");
    expect(rule(".ib-main form .ib-glass-button__control:disabled")).toContain("opacity: 0.6");
  });

  it("keeps glass layers out of the form field row grid", () => {
    expect(css).toContain(".ib-glass-field, .ib-glass-field *");
  });
});
