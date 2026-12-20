import { css, rule } from "./styles-test-helpers";

describe("page content wrapper styles", () => {
  const wrapper = rule(".ib-content");

  it("fills the full width of main and grows to its full height", () => {
    expect(wrapper).toContain("width: 100%");
    expect(wrapper).toContain("flex: 1 1 auto");
    expect(rule(".ib-main")).toContain("display: flex");
    expect(rule(".ib-main")).toContain("flex-direction: column");
  });

  it("does not add its own scroll container", () => {
    expect(wrapper).not.toContain("overflow");
  });

  it("uses no backdrop filter", () => {
    expect(wrapper).toContain("backdrop-filter: none");
  });

  it("shares the --lq-surface fill with the list table", () => {
    expect(wrapper).toContain("background: var(--lq-surface)");
    expect(rule(".ib-list-table")).toContain("background: var(--lq-surface)");
  });

  it.each(["rgba(255, 255, 255, 0.76)", "rgba(20, 27, 28, 0.78)", "#ffffff", "#141b1c"])(
    "defines --lq-surface as %s in the theme layer",
    (value) => {
      expect(css).toContain(`--lq-surface: ${value}`);
    },
  );
});
