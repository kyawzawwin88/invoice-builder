import { css, rule } from "./styles-test-helpers";

describe("liquid glass form styles (issue #120)", () => {
  it("makes the form a 22 px glass container with a rim border", () => {
    const form = rule(".ib-main form:not(.ib-search)");
    expect(form).toContain("border: 1px solid var(--ib-control-border)");
    expect(form).toContain("border-radius: var(--ib-radius-panel)");
  });

  it("styles the field control with glass tokens, a 44 px height and an accent focus ring", () => {
    const control = rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field__control");
    expect(control).toContain("min-height: 44px");
    expect(control).toContain("color: var(--lq-text)");
    expect(control).toContain("background: transparent");
    expect(rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field__control:focus-visible")).toContain(
      "3px solid var(--lq-accent)",
    );
  });

  it("marks an invalid field with the danger token and keeps the textarea resizable", () => {
    expect(css).toContain('.ib-glass-field:has(.ib-glass-field__control[aria-invalid="true"])');
    expect(rule('.ib-main :is(form, .ib-form-fields) .ib-glass-field:has(.ib-glass-field__control[aria-invalid="true"])')).toContain(
      "var(--ib-danger)",
    );
    expect(rule(".ib-main :is(form, .ib-form-fields) textarea.ib-glass-field__control")).toContain("resize: vertical");
  });

  it("styles form buttons as accent pill buttons with a light top edge", () => {
    const button = rule(".ib-main :is(form, .ib-form-fields) .ib-glass-button__control");
    expect(button).toContain("background: var(--ib-primary)");
    expect(button).toContain("border-radius: 999px");
    expect(button).toContain("box-shadow: var(--ib-primary-edge)");
    expect(rule(".ib-main :is(form, .ib-form-fields) .ib-glass-button__control:disabled")).toContain("opacity: 0.6");
  });

  it("keeps glass layers out of the form field row grid", () => {
    expect(css).toContain(".ib-glass-field, .ib-glass-field *");
  });
});
