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
