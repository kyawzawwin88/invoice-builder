import { readSettlement, settlementValuesOf, EMPTY_SETTLEMENT, type SettlementValues } from "./settlement";
import { validateSettlement } from "./settlement-rules";

const now = new Date("2026-03-10T12:00:00Z");
const full: SettlementValues = { settlementCurrency: "SGD", exchangeRate: "1.34567891", rateDate: "2026-03-10" };
const check = (change: Partial<SettlementValues> = {}) => validateSettlement({ ...full, ...change }, "USD", now);
const wrong = (change: Partial<SettlementValues>) => {
  const result = check(change);
  return result.ok ? [] : Object.keys(result.errors);
};

describe("validateSettlement", () => {
  it("keeps the trimmed rate as the text that was typed", () => {
    expect(check({ exchangeRate: " 1.34567891 " })).toEqual({
      ok: true,
      value: { currency: "SGD", rate: "1.34567891", rateDate: "2026-03-10" },
    });
  });

  it("accepts the longest rate without losing a digit", () => {
    expect(check({ exchangeRate: "9999999999.99999999" })).toMatchObject({ value: { rate: "9999999999.99999999" } });
  });

  it("is none when all three are empty", () => {
    expect(validateSettlement({ ...EMPTY_SETTLEMENT, exchangeRate: "  " }, "USD", now)).toEqual({ ok: true, value: null });
  });

  it("names each missing field", () => {
    expect(wrong({ exchangeRate: "" })).toEqual(["exchangeRate"]);
    expect(wrong({ rateDate: "" })).toEqual(["rateDate"]);
    expect(wrong({ settlementCurrency: "" })).toEqual(["settlementCurrency"]);
    expect(wrong({ settlementCurrency: "", rateDate: "" })).toEqual(["settlementCurrency", "rateDate"]);
    expect(wrong({ settlementCurrency: "", exchangeRate: "" })).toEqual(["settlementCurrency", "exchangeRate"]);
  });

  it("refuses the invoice currency and a currency outside the list", () => {
    expect(wrong({ settlementCurrency: "USD" })).toEqual(["settlementCurrency"]);
    expect(wrong({ settlementCurrency: "XYZ" })).toEqual(["settlementCurrency"]);
  });

  it.each(["0", "0.00000000", "-1", "1,5", "1e3", ".5", "1.", "abc", "12345678901", "1.123456789"])("refuses the rate %s", (exchangeRate) => {
    expect(wrong({ exchangeRate })).toEqual(["exchangeRate"]);
  });

  it.each(["2026-02-30", "10/03/2026", "2026-03-12"])("refuses the date %s", (rateDate) => {
    expect(wrong({ rateDate })).toEqual(["rateDate"]);
  });

  it("accepts the day that has already started furthest east", () => {
    expect(check({ rateDate: "2026-03-11" }).ok).toBe(true);
  });
});

describe("settlement form text", () => {
  it("reads the submitted fields, empty when absent", () => {
    const data = new FormData();
    data.set("settlementCurrency", "SGD");
    expect(readSettlement(data)).toEqual({ ...EMPTY_SETTLEMENT, settlementCurrency: "SGD" });
  });

  it("turns a stored settlement back into the fields", () => {
    expect(settlementValuesOf({ currency: "SGD", rate: "1.34567891", rateDate: "2026-03-10" })).toEqual(full);
    expect(settlementValuesOf(undefined)).toEqual(EMPTY_SETTLEMENT);
  });
});
