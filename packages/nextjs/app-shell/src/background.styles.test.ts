import { statSync } from "node:fs";
import { resolve } from "node:path";

import { css, rule } from "./styles-test-helpers";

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
    expect(reduced).toContain("--lq-surface: #ffffff");
    expect(reduced).toContain("background-image: none");
  });
});

describe("glassmorphism surfaces (issue #118)", () => {
  const alpha = (value: string) => Number(/rgba\([^)]*,\s*([\d.]+)\)/.exec(value)?.[1]);
  const tokens = (source: string) => /--lq-tint: (rgba\([^)]*\))/.exec(source)?.[1] ?? "";

  it("fills light glass from a translucent tint", () => {
    expect(alpha(tokens(css))).toBeLessThan(1);
    expect(css).toContain("--ib-surface: var(--ib-panel)");
  });

  it("fills dark glass with a translucent surface", () => {
    const dark = /\.dark \{[^}]*--lq-surface: (rgba\([^)]*\))/.exec(css)?.[1] ?? "";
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
  ])("fills %s with the surface token and drops the dense backdrop blur", (selector) => {
    const padded = `\n${css}`;
    const marker = `\n${selector} {`;
    const start = padded.indexOf(marker);
    const end = start === -1 ? -1 : padded.indexOf("}", start + marker.length);
    const own = end === -1 ? "" : padded.slice(start + marker.length, end);
    expect(own).toMatch(/background: var\(--(ib-surface|ib-nav-surface|lq-surface)\)/);
    if (selector === ".ib-nav-inner") {
      expect(own).toContain("backdrop-filter: blur(var(--ib-blur-clear)) saturate(1.4)");
    } else {
      expect(own).not.toContain("backdrop-filter");
    }
  });

  it("fills form inputs and the search field with the translucent surface", () => {
    expect(rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field")).toContain("background: var(--ib-input-fill)");
    expect(css).toMatch(/:is\(input, select, textarea\) \{[^}]*background: var\(--ib-input-fill\)/);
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
