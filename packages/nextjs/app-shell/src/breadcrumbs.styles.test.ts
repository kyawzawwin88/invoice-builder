import { css, rule } from "./styles-test-helpers";

describe("breadcrumb styles", () => {
  it("lays the trail out inside the glass toolbar without its own blur or --ib-* tokens", () => {
    expect(rule(".ib-glass-toolbar")).toContain("margin: 0 0 16px");
    expect(rule(".ib-glass-toolbar")).toContain("width: fit-content");
    expect(rule(".ib-glass-toolbar__content")).toContain("padding: 0 12px");
    expect(rule(".ib-breadcrumbs__link")).toContain("var(--lq-accent)");
    expect(css).not.toMatch(/\.ib-breadcrumbs[^{]*\{[^}]*(backdrop-filter|--ib-)/);
  });

  it("gives links a visible 3px accent focus ring", () => {
    expect(rule(".ib-breadcrumbs__link:focus-visible")).toContain("3px solid var(--lq-accent)");
  });

  it("keeps every link at least 44px tall", () => {
    const link = rule(".ib-breadcrumbs__link");
    expect(link).toContain("min-height: 44px");
    expect(link).toContain("inline-flex");
  });

  it("marks the current page with the text token and bold", () => {
    const current = rule('.ib-breadcrumbs__item [aria-current="page"]');
    expect(current).toContain("var(--lq-text)");
    expect(current).toContain("700");
  });

  it("separates crumbs with a decorative divider", () => {
    expect(css).toContain(".ib-breadcrumbs__item + .ib-breadcrumbs__item::before");
  });
});
