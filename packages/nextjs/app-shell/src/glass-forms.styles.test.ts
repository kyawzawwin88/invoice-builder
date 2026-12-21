import { css, rule } from "./styles-test-helpers";

describe("liquid glass form styles (issue #120)", () => {
  it("makes the form a 22 px glass container with a rim border", () => {
    const form = rule(".ib-main form:not(.ib-search)");
    expect(form).toContain("border: 1px solid var(--lq-rim-lo)");
    expect(form).toContain("border-radius: var(--ib-radius-panel)");
  });

  it("styles the field control with glass tokens and a 44 px height", () => {
    const control = rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field__control");
    expect(control).toContain("min-height: 44px");
    expect(control).toContain("color: var(--lq-text)");
    expect(control).toContain("background: transparent");
  });

  it("shows focus as an accent rim with a soft halo on the glass field, never as an outline (issue #148)", () => {
    const control = rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field__control:focus-visible");
    expect(control).toContain("outline: none");
    const rim = rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field:focus-within");
    expect(rim).toContain("border-color: var(--lq-accent)");
    expect(rim).toContain("box-shadow: var(--lq-focus-halo)");
    expect(css).toContain("--lq-focus-halo: 0 0 0 3px color-mix(in srgb, var(--lq-accent) 22%, transparent)");
    expect(css).not.toContain("0 0 0 2px var(--lq-accent)");
    expect(css).not.toMatch(/:is\(input, select, textarea\):focus-visible[^{]*\{[^}]*outline: [23]px/);
    expect(css).not.toMatch(/glass-field__control:focus-visible \{[^}]*outline: [23]px/);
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

  it("draws no glass rim behind a filled button and one outline on a field", () => {
    expect(css).toMatch(/\.ib-glass-button:not\(\.ib-detail-actions \*\) > span \{\s*display: none/);
    expect(rule(".ib-glass-field > .liqui-glass__shine")).toContain("display: none");
    expect(rule(".ib-main :is(form, .ib-form-fields) .ib-glass-field")).toContain("border: 1px solid var(--ib-control-border)");
  });

  it("keeps glass layers out of the form field row grid", () => {
    expect(css).toContain(".ib-glass-field, .ib-glass-field *");
  });
});
