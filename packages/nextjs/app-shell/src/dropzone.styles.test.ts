import { css, rule } from "./styles-test-helpers";

describe("liquid glass drop zone styles (issue #205)", () => {
  it("draws a dashed glass rim from --lq tokens", () => {
    const zone = rule(".ib-glass-dropzone");
    expect(zone).toContain("border: 1px dashed var(--lq-rim-hi)");
    expect(zone).toContain("box-shadow: var(--lq-edge)");
  });

  it("shows focus and drag as the accent rim with the focus halo, never an outline", () => {
    const active = rule(".ib-glass-dropzone:focus-visible,\n.ib-glass-dropzone[data-drag-active]");
    expect(active).toContain("outline: none");
    expect(active).toContain("border-color: var(--lq-accent)");
    expect(active).toContain("box-shadow: var(--lq-focus-halo)");
  });

  it("makes a rejected file solid, not colour only, and uses no legacy --ib tokens", () => {
    expect(rule('.ib-glass-dropzone[aria-invalid="true"]')).toContain("border-style: solid");
    const start = css.indexOf("Liquid glass drop zone");
    const own = css.slice(start, css.indexOf("color: var(--lq-text-dim);", start));
    expect(own).toContain(".ib-glass-dropzone__content");
    expect(own).not.toContain("var(--ib-");
  });
});
