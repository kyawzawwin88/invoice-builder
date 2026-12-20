import { css, rule } from "./styles-test-helpers";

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
