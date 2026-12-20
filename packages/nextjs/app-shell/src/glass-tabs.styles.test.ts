import { css, rule } from "./styles-test-helpers";

describe("liquid glass tabs styles (issue #134)", () => {
  it("highlights the selected tab with the glass highlight token and bold text", () => {
    const selected = rule('.ib-tabs__tab[aria-selected="true"]');
    expect(selected).toContain("background: var(--lq-highlight)");
    expect(selected).toContain("font-weight: 700");
  });

  it("shows a 3 px accent focus ring on tabs and panels", () => {
    expect(rule(".ib-tabs__tab:focus-visible,\n.ib-tabs__panel:focus-visible")).toContain(
      "3px solid var(--lq-accent)",
    );
  });

  it("keeps tabs touch sized and coloured from tokens only", () => {
    const tab = rule(".ib-tabs__tab");
    expect(tab).toContain("min-height: 44px");
    expect(tab).toContain("color: var(--lq-text)");
  });

  it("hides inactive panels", () => {
    expect(rule(".ib-tabs__panel[hidden]")).toContain("display: none");
  });

  it("styles fields outside the form element like fields inside it", () => {
    expect(css).toContain(".ib-main :is(form, .ib-form-fields) .ib-glass-field__control");
    expect(css).toContain(".ib-main :is(form:not(.ib-search), .ib-form-fields)) label");
  });
});
