import { css, rule } from "./styles-test-helpers";

describe("breadcrumb styles", () => {
  it("uses the translucent glass surface tokens", () => {
    const strip = rule(".ib-breadcrumbs");
    expect(strip).toContain("var(--ib-surface)");
    expect(strip).toContain("backdrop-filter");
    expect(strip).toContain("var(--ib-border)");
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
    expect(current).toContain("var(--ib-text)");
    expect(current).toContain("700");
  });

  it("separates crumbs with a decorative divider", () => {
    expect(css).toContain(".ib-breadcrumbs__item + .ib-breadcrumbs__item::before");
  });
});
