import { render, screen } from "@testing-library/react";
import { GlassInput, GlassSelect, GlassTextarea } from "./glass-field";

describe("glass form fields", () => {
  it("wraps a labelled native input in a glass surface", () => {
    const { container } = render(
      <>
        <label htmlFor="n">Name</label>
        <GlassInput id="n" name="n" defaultValue="Acme" aria-invalid />
      </>,
    );
    const input = screen.getByLabelText("Name");
    expect(input.tagName).toBe("INPUT");
    expect(input.className).toBe("ib-glass-field__control");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector(".liqui-glass.ib-glass-field")?.contains(input)).toBe(true);
  });

  it("wraps a native select with its options in a glass surface", () => {
    const { container } = render(
      <>
        <label htmlFor="c">Currency</label>
        <GlassSelect id="c" defaultValue="USD">
          <option value="USD">USD</option>
        </GlassSelect>
      </>,
    );
    const select = screen.getByRole("combobox", { name: "Currency" });
    expect(select.className).toBe("ib-glass-field__control");
    expect(container.querySelector(".liqui-glass.ib-glass-field")?.contains(select)).toBe(true);
  });

  it("wraps a native textarea in a glass surface", () => {
    const { container } = render(
      <>
        <label htmlFor="a">Address</label>
        <GlassTextarea id="a" rows={4} defaultValue="1 Main St" />
      </>,
    );
    const area = screen.getByRole("textbox", { name: "Address" });
    expect(area.className).toBe("ib-glass-field__control");
    expect(container.querySelector(".liqui-glass.ib-glass-field")?.contains(area)).toBe(true);
  });
});
