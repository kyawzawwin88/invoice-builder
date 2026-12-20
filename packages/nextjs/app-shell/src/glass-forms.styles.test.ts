import { css, rule } from "./styles-test-helpers";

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
