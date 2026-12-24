import { fireEvent, render, screen } from "@testing-library/react";
import { chooseOption, optionTexts, selectInput } from "../vitest.select";
import { GlassCheckbox, GlassInput, GlassSelect, GlassTextarea } from "./glass-field";

const CURRENCIES = [
  { value: "", label: "No default" },
  { value: "USD", label: "US dollar" },
  { value: "EUR", label: "Euro" },
];

describe("glass text fields", () => {
  it("puts a labelled native input on the default glass and passes a server error on", () => {
    render(
      <>
        <label htmlFor="n">Name</label>
        <GlassInput id="n" name="n" defaultValue="Acme" aria-invalid />
      </>,
    );
    const input = screen.getByLabelText("Name");
    expect(input.tagName).toBe("INPUT");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.hasAttribute("data-invalid")).toBe(true);
    expect(input.hasAttribute("data-touched")).toBe(true);
    expect(input.closest(".liqui-glass")).not.toBeNull();
  });

  it("shows a mark such as a currency symbol before the text, on the same glass", () => {
    render(<GlassInput aria-label="Price" start="$" />);
    expect(screen.getByLabelText("Price").closest(".liqui-glass")?.textContent).toBe("$");
  });

  it("puts a native textarea on the same glass", () => {
    render(
      <>
        <label htmlFor="a">Address</label>
        <GlassTextarea id="a" rows={4} defaultValue="1 Main St" />
      </>,
    );
    const area = screen.getByRole("textbox", { name: "Address" }) as HTMLTextAreaElement;
    expect(area.tagName).toBe("TEXTAREA");
    expect(area.value).toBe("1 Main St");
    expect(area.closest(".liqui-glass")).not.toBeNull();
  });
});

describe("field focus ring", () => {
  it("uses the grey field token on inputs, textareas and selects, not the accent", () => {
    render(
      <>
        <GlassInput aria-label="Name" />
        <GlassTextarea aria-label="Address" />
        <GlassSelect label="Currency" options={CURRENCIES} />
      </>,
    );
    const surfaces = [
      screen.getByRole("textbox", { name: "Name" }).closest(".liqui-glass"),
      screen.getByRole("textbox", { name: "Address" }).closest(".liqui-glass"),
      screen.getByRole("combobox", { name: "Currency" }),
    ];
    for (const surface of surfaces) {
      expect(surface?.className).toContain("focus-visible");
      expect(surface?.className).toContain("shadow-[0_0_0_3.5px_var(--ib-field-focus)]");
    }
    expect(surfaces[0]?.className).not.toContain("--lq-accent");
    expect(surfaces[2]?.className).not.toContain("--lq-accent");
  });
});

describe("GlassSelect", () => {
  it("is named by its label, lists its options and submits the chosen value", async () => {
    render(<GlassSelect label="Currency" id="c" name="currency" defaultValue="USD" options={CURRENCIES} />);
    expect(screen.getByRole("combobox", { name: "Currency" }).textContent).toBe("US dollar");
    expect(await optionTexts("Currency")).toEqual(["No default", "US dollar", "Euro"]);
    await chooseOption("Currency", "Euro");
    expect(selectInput("Currency").name).toBe("currency");
    expect(selectInput("Currency").value).toBe("EUR");
  });

  it("reports the choice and keeps the controlled value", async () => {
    const onValueChange = vi.fn();
    render(<GlassSelect label="Currency" value="" options={CURRENCIES} onValueChange={onValueChange} />);
    await chooseOption("Currency", "Euro");
    expect(onValueChange).toHaveBeenCalledWith("EUR");
    expect(selectInput("Currency").value).toBe("");
  });

  it("links a server error to the control", () => {
    render(<GlassSelect label="Currency" options={CURRENCIES} aria-invalid aria-describedby="c-error" />);
    const select = screen.getByRole("combobox", { name: "Currency" });
    expect(select.getAttribute("aria-invalid")).toBe("true");
    expect(select.getAttribute("aria-describedby")).toBe("c-error");
  });
});

describe("GlassCheckbox", () => {
  it("is named by its text and toggles from it", () => {
    render(<GlassCheckbox name="terms">I agree</GlassCheckbox>);
    const box = screen.getByRole("checkbox", { name: "I agree" });
    expect(box.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(box);
    expect(box.getAttribute("aria-checked")).toBe("true");
  });
});

describe("controlled GlassCheckbox", () => {
  it("shows the given state and reports each change", () => {
    const onCheckedChange = vi.fn();
    render(
      <GlassCheckbox checked={false} onCheckedChange={onCheckedChange}>
        Week 1
      </GlassCheckbox>,
    );
    const box = screen.getByRole("checkbox", { name: "Week 1" });
    fireEvent.click(box);
    expect(onCheckedChange.mock.calls[0][0]).toBe(true);
    expect(box.getAttribute("aria-checked")).toBe("false");
  });
});
