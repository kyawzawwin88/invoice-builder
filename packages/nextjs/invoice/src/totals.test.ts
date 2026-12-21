import { CURRENCIES } from "./validation";
import { computeTotals, currencyDigits, currencySymbol, formatMoney, previewTotals } from "./totals";

const item = (quantity: number, unitPrice: number) => ({ description: "x", quantity, unitPrice });
const row = (quantity: string, unitPrice: string) => ({ description: "x", quantity, unitPrice });

describe("currencyDigits", () => {
  it("is 0 for JPY and 2 for every other supported currency", () => {
    for (const code of CURRENCIES) {
      expect(currencyDigits(code)).toBe(code === "JPY" ? 0 : 2);
    }
  });
});

describe("computeTotals", () => {
  it("is all zero without line items", () => {
    expect(computeTotals([], "USD", 10)).toEqual({ subtotal: 0, tax: 0, total: 0 });
  });

  it("sums line amounts without float error", () => {
    // 0.1 + 0.2 style sums: 3 × 0.10 and 3 × 0.20 are exactly 0.30 and 0.60
    expect(computeTotals([item(3, 0.1), item(3, 0.2)], "USD", null)).toEqual({ subtotal: 90, tax: 0, total: 90 });
  });

  it("rounds each line amount half away from zero before summing", () => {
    // 0.5 × 0.01 = 0.005 → 0.01 each, so two lines make 0.02 (not 0.01 from 0.01 total)
    expect(computeTotals([item(0.5, 0.01), item(0.5, 0.01)], "USD", null).subtotal).toBe(2);
    expect(computeTotals([item(0.49, 0.01)], "USD", null).subtotal).toBe(0);
  });

  it("rounds tax once on the subtotal", () => {
    // subtotal 10.00 × 8.25% = 0.825 → 0.83
    expect(computeTotals([item(1, 10)], "USD", 8.25)).toEqual({ subtotal: 1000, tax: 83, total: 1083 });
    // 0.10 × 5% = 0.005 → 0.01
    expect(computeTotals([item(1, 0.1)], "USD", 5)).toEqual({ subtotal: 10, tax: 1, total: 11 });
  });

  it("uses whole units for JPY", () => {
    // 2.5 × 3 = 7.5 → 8; tax 8 × 10% = 0.8 → 1
    expect(computeTotals([item(2.5, 3)], "JPY", 10)).toEqual({ subtotal: 8, tax: 1, total: 9 });
  });

  it("treats a zero rate and a null rate alike", () => {
    expect(computeTotals([item(2, 5)], "EUR", 0)).toEqual(computeTotals([item(2, 5)], "EUR", null));
  });
});

describe("previewTotals", () => {
  it("matches computeTotals for valid text", () => {
    expect(previewTotals([row("2", "10.50"), row(" 1 ", "0.99")], "USD", " 8.25 ")).toEqual(
      computeTotals([item(2, 10.5), item(1, 0.99)], "USD", 8.25),
    );
  });

  it("counts invalid rows and an invalid or empty rate as nothing", () => {
    expect(previewTotals([row("abc", "5"), row("1", ""), row("1", "5")], "USD", "")).toEqual({
      subtotal: 500,
      tax: 0,
      total: 500,
    });
    expect(previewTotals([row("1", "5")], "USD", "12.345").tax).toBe(0);
  });
});

describe("formatMoney", () => {
  it("formats with the currency's own decimals", () => {
    expect(formatMoney(123456, "USD")).toBe("$1,234.56");
    expect(formatMoney(1235, "JPY")).toBe("¥1,235");
    expect(formatMoney(0, "MMK")).toContain("0.00");
  });
});

describe("currencySymbol", () => {
  it("is the currency's mark, or its code when it has none", () => {
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("CHF")).toBe("CHF");
  });
});
