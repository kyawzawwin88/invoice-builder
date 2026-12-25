import { fireEvent, render, screen } from "@testing-library/react";
import { chooseOption, optionTexts, selectInput } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { InvoiceEditor } from "./editor";
import { EMPTY_SETTLEMENT, type SettlementValues } from "./settlement";
import { CURRENCIES, EMPTY_VALUES, type InvoiceFormState } from "./validation";

const renderEditor = (settlement?: SettlementValues, action: () => Promise<InvoiceFormState> = async () => undefined) =>
  render(
    <InvoiceEditor action={action} initial={EMPTY_VALUES} customers={[]} settlement={settlement} submitLabel="Save" renderAddCustomer={() => null} />,
  );
const input = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

describe("settlement fields of the invoice editor", () => {
  it("are absent from an editor without settlement details", () => {
    renderEditor();
    expect(screen.queryByRole("combobox", { name: "Settlement currency" })).toBeNull();
    expect(screen.queryByLabelText("Exchange rate")).toBeNull();
    expect(screen.queryByLabelText("Rate date")).toBeNull();
  });

  it("show the stored values and say which way the rate goes", () => {
    renderEditor({ settlementCurrency: "SGD", exchangeRate: "1.34567891", rateDate: "2026-03-10" });
    expect(selectInput("Settlement currency").value).toBe("SGD");
    expect(input("Exchange rate").value).toBe("1.34567891");
    expect(input("Rate date").value).toBe("2026-03-10");
    const hint = document.getElementById(input("Exchange rate").getAttribute("aria-describedby")!);
    expect(hint?.textContent).toBe("How many SGD 1 USD buys");
  });

  it("offer no settlement currency first, and keep what is chosen and typed", async () => {
    renderEditor(EMPTY_SETTLEMENT);
    expect(screen.getByText("How many units of the settlement currency 1 USD buys")).toBeTruthy();
    expect(await optionTexts("Settlement currency")).toEqual(["Same as invoice currency", ...CURRENCIES]);
    await chooseOption("Settlement currency", "EUR");
    fireEvent.change(input("Exchange rate"), { target: { value: "0.9" } });
    fireEvent.change(input("Rate date"), { target: { value: "2026-03-09" } });
    expect(selectInput("Settlement currency").value).toBe("EUR");
    expect(input("Exchange rate").value).toBe("0.9");
    expect(input("Rate date").value).toBe("2026-03-09");
  });

  it("link each refused field to its error and keep the values", async () => {
    const errors = { settlementCurrency: "Bad currency", exchangeRate: "Bad rate", rateDate: "Bad date" };
    renderEditor({ settlementCurrency: "SGD", exchangeRate: "0", rateDate: "2026-03-10" }, async () => ({ errors, values: EMPTY_VALUES }));
    fireEvent.submit(screen.getByRole("button", { name: "Save" }).closest("form")!);
    expect(await screen.findByText("Bad rate")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Settlement currency" }).getAttribute("aria-describedby")).toContain("settlementCurrency-error");
    expect(input("Exchange rate").getAttribute("aria-describedby")).toBe("exchangeRate-hint exchangeRate-error");
    expect(input("Rate date").getAttribute("aria-describedby")).toBe("rateDate-error");
    expect(input("Rate date").getAttribute("aria-invalid")).toBe("true");
    expect(input("Exchange rate").value).toBe("0");
  });
});
