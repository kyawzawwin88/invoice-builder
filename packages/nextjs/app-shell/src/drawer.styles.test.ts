import { css, rule } from "./styles-test-helpers";

describe("drawer styles", () => {
  it("slides in from the inline-end edge over a scrim", () => {
    expect(rule(".ib-drawer")).toContain("position: fixed");
    const panel = rule(".ib-drawer__panel");
    expect(panel).toContain("inset-inline-end");
    expect(panel).toContain("var(--lq-shadow)");
    expect(panel).toContain("var(--ib-control-border)");
    expect(rule(".ib-drawer__backdrop")).toContain("var(--ib-scrim)");
  });

  it("keeps the scrim dark in both themes", () => {
    expect(rule(":root")).toContain("--ib-scrim: rgba(20, 20, 26, 0.4)");
    expect(rule(".dark")).toContain("--ib-scrim: rgba(0, 0, 0, 0.6)");
  });

  it("keeps the close button its natural width in the header", () => {
    const close = rule(".ib-drawer__header .ib-glass-button");
    expect(close).toContain("width: auto");
    expect(close).toContain("flex-shrink: 0");
  });

  it("uses design tokens only, so both themes apply", () => {
    const drawer = css.slice(css.indexOf(".ib-drawer {"));
    expect(drawer).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  it("animates only when motion is not reduced", () => {
    const motion = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"));
    expect(motion).toContain("animation: ib-drawer-in");
    expect(rule(".ib-drawer__panel")).not.toContain("animation");
  });
});
