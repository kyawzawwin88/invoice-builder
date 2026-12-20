import { css, rule } from "./styles-test-helpers";

type Rgba = readonly [number, number, number, number];

const hex = (value: string): Rgba => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).concat(1) as unknown as Rgba;
const rgba = (value: string): Rgba => {
  const [r, g, b, a = 1] = (/rgba?\(([^)]*)\)/.exec(value)?.[1] ?? "").split(",").map(Number);
  return [r!, g!, b!, a];
};
/** Source-over blend of a translucent colour onto an opaque backdrop. */
const over = (top: Rgba, bottom: Rgba): Rgba => [
  ...([0, 1, 2] as const).map((i) => top[i]! * top[3] + bottom[i]! * (1 - top[3])),
  1,
] as unknown as Rgba;
const luminance = ([r, g, b]: Rgba) => {
  const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const contrast = (a: Rgba, b: Rgba) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const token = (name: string, source: string) =>
  new RegExp(`${name}: ([^;]+);`).exec(source)?.[1]?.trim() ?? "";
const lightTokens = `${/:root \{ color-scheme: light;([^}]*)\}/.exec(css)?.[1]}${/\n:root \{\n([^}]*)\}/.exec(css)?.[1]}`;
const darkTokens = `${/\.dark \{ color-scheme: dark;([^}]*)\}/.exec(css)?.[1]}${/\n\.dark \{\n([^}]*)\}/.exec(css)?.[1]}`;

describe("liquid glass theme tokens (issue #124)", () => {
  it.each([
    ["--lq-text", "rgba(20, 20, 26, 0.92)", "rgba(255, 255, 255, 0.92)"],
    ["--lq-text-dim", "rgba(20, 20, 26, 0.7)", "rgba(255, 255, 255, 0.68)"],
    ["--lq-tint", "rgba(255, 255, 255, 0.42)", "rgba(22, 32, 33, 0.46)"],
    ["--lq-rim-hi", "rgba(20, 20, 26, 0.48)", "rgba(255, 255, 255, 0.42)"],
    ["--lq-accent", "#8a5a00", "#e5c07b"],
    ["--ib-panel", "rgba(255, 255, 255, 0.76)", "rgba(20, 27, 28, 0.78)"],
    ["--ib-input-fill", "rgba(255, 255, 255, 0.82)", "rgba(8, 12, 13, 0.6)"],
    ["--ib-canvas", "#dfe6e4", "#0b1011"],
    ["--ib-on-primary", "#ffffff", "#14141a"],
  ])("sets %s for light and dark", (name, light, dark) => {
    expect(token(name, lightTokens)).toBe(light);
    expect(token(name, darkTokens)).toBe(dark);
  });

  it("keeps every token in the shared stylesheet, never in an app", () => {
    expect(css).toContain("Apps must not redefine any --lq-* or --ib-* token");
  });
});

describe("liquid glass contrast over the fallback canvas (issue #124)", () => {
  const themes = [
    ["light", hex("#dfe6e4"), "rgba(255, 255, 255, 0.76)", "rgba(20, 20, 26, 0.92)", "rgba(20, 20, 26, 0.7)", "rgba(20, 20, 26, 0.48)", "#8a5a00", "#ffffff"],
    ["dark", hex("#0b1011"), "rgba(20, 27, 28, 0.78)", "rgba(255, 255, 255, 0.92)", "rgba(255, 255, 255, 0.68)", "rgba(255, 255, 255, 0.42)", "#e5c07b", "#14141a"],
  ] as const;

  it.each(themes)("meets 4.5:1 text and 3:1 control contrast in %s", (_t, canvas, panel, text, muted, border, accent, onAccent) => {
    const panelColour = over(rgba(panel), canvas);
    expect(contrast(over(rgba(text), panelColour), panelColour)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(over(rgba(muted), panelColour), panelColour)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(over(rgba(border), panelColour), panelColour)).toBeGreaterThanOrEqual(3);
    expect(contrast(hex(accent), panelColour)).toBeGreaterThanOrEqual(3);
    expect(contrast(hex(onAccent), hex(accent))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("liquid glass surfaces (issue #124)", () => {
  it("makes dense panels 22 px radius with a 30 px blur and clear glass a 3 px blur", () => {
    expect(css).toContain("--ib-radius-panel: 22px");
    expect(css).toContain("--ib-blur-dense: 30px");
    expect(css).toContain("--ib-blur-clear: 3px");
    expect(rule(".ib-list-table")).toContain("border-radius: var(--ib-radius-panel)");
    expect(rule(".ib-metric-card")).toContain("border-radius: var(--ib-radius-panel)");
  });

  it("shapes primary buttons as accent pills with a light top edge", () => {
    expect(rule(".ib-search button")).toContain("border-radius: 999px");
    expect(rule(".ib-search button")).toContain("box-shadow: var(--ib-primary-edge)");
    expect(css).toContain("--ib-primary-edge: inset 0 1px 0 rgba(255, 255, 255, 0.55)");
  });

  it("falls back to denser tints where backdrop-filter is unsupported", () => {
    const fallback = /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";
    expect(fallback).toContain("--lq-tint: rgba(255, 255, 255, 0.82)");
    expect(fallback).toContain("--ib-panel: rgba(255, 255, 255, 0.94)");
  });

  it("makes surfaces solid for reduced transparency and stops motion for reduced motion", () => {
    const transparency = /prefers-reduced-transparency: reduce\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";
    expect(transparency).toContain("--lq-tint: #ffffff");
    expect(transparency).toContain("--lq-tint: #141b1c");
    const motion = /prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";
    expect(motion).toContain("animation-duration: 0.01ms !important");
    expect(motion).toContain("transition-duration: 0.01ms !important");
  });

  it("keeps mobile layouts inside the viewport", () => {
    const small = /@media \(max-width: 767px\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";
    expect(small).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(".ib-nav", small)).toContain("margin: var(--ib-nav-inset)");
  });
});
