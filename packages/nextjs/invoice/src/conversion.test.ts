import { convertSettlement } from "./conversion";
import { formatMoney } from "./totals";

const convert = (rate: string, from: string, to: string, subtotal: number, total = subtotal) =>
  convertSettlement({ currency: to, rate, rateDate: "2026-03-10" }, from, { subtotal, tax: total - subtotal, total }).totals;

describe("convertSettlement", () => {
  it("keeps the settlement and adds its totals", () => {
    const settlement = { currency: "SGD", rate: "1.34", rateDate: "2026-03-10" };
    expect(convertSettlement(settlement, "USD", { subtotal: 10000, tax: 800, total: 10800 })).toEqual({
      ...settlement,
      totals: { subtotal: "13400", tax: "1072", total: "14472" },
    });
  });

  it("rounds a tie away from zero, and below a tie down", () => {
    expect(convert("0.5", "USD", "SGD", 1)?.total).toBe("1");
    expect(convert("0.49999999", "USD", "SGD", 1)?.total).toBe("0");
    expect(convert("2.5", "USD", "SGD", 3)?.total).toBe("8");
  });

  it("takes the tax as the difference, so the three add up", () => {
    // 0.5 and 1.0 cents: tax converted on its own would give 1 and a sum of 2.
    expect(convert("0.5", "USD", "SGD", 1, 2)).toEqual({ subtotal: "1", tax: "0", total: "1" });
  });

  it("converts into and out of a currency without decimals", () => {
    expect(convert("150.25", "USD", "JPY", 1000)?.total).toBe("1503");
    expect(convert("0.0067", "JPY", "USD", 1503)?.total).toBe("1007");
  });

  it("uses every one of a rate's 8 decimals", () => {
    expect(convert("1.23456789", "USD", "SGD", 100_000_000)?.total).toBe("123456789");
    expect(convert("0.00000001", "USD", "SGD", 100_000_000)?.total).toBe("1");
  });

  it("stays exact beyond what a number holds", () => {
    const totals = convert("9999999999.99999999", "JPY", "USD", Number.MAX_SAFE_INTEGER)!;
    expect(totals.total).toBe("9007199254740990990992800745");
    expect(formatMoney(totals.total, "USD", "code").replace(/\s/g, " ")).toBe("USD 90,071,992,547,409,909,909,928,007.45");
  });
});

describe("formatMoney of integer text", () => {
  it("writes the currency's own decimals", () => {
    expect(formatMoney("5", "USD")).toBe("$0.05");
    expect(formatMoney("1503", "JPY")).toBe("¥1,503");
  });
});
