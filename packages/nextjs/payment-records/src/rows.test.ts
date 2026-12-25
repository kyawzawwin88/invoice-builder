// @vitest-environment node
import type { ParsedRow } from "./contracts";
import { checkRows, readAmount, readDay, type FileSettings } from "./rows";

const NOW = new Date("2026-03-10T12:00:00Z");
const settings: FileSettings = { dateFormat: "YYYY-MM-DD", currency: "USD" };
const row = (n: number, extra: Partial<ParsedRow> = {}): ParsedRow => ({
  row: String(n),
  date: "2026-03-01",
  amount: "10.50",
  reference: "INV-1",
  payer: "Acme",
  currency: "",
  ...extra,
});

describe("readDay", () => {
  it.each([
    ["2026-03-04", "YYYY-MM-DD", "2026-03-04"],
    ["04/03/2026", "DD/MM/YYYY", "2026-03-04"],
    ["04/03/2026", "MM/DD/YYYY", "2026-04-03"],
    ["4/3/2026", "DD/MM/YYYY", "2026-03-04"],
  ] as const)("reads %s as %s", (text, format, day) => {
    expect(readDay(text, format)?.toISOString()).toBe(`${day}T00:00:00.000Z`);
  });

  it.each([
    ["31/02/2026", "DD/MM/YYYY"],
    ["2026-03-04", "DD/MM/YYYY"],
    ["04/03/26", "MM/DD/YYYY"],
    ["4/3/2026", "YYYY-MM-DD"],
    ["", "YYYY-MM-DD"],
  ] as const)("refuses %s as %s", (text, format) => {
    expect(readDay(text, format)).toBeNull();
  });
});

describe("readAmount", () => {
  it.each([
    ["10.50", "USD", 1050],
    ["0.07", "USD", 7],
    ["1,234,567.8", "USD", 123456780],
    ["500", "JPY", 500],
  ])("reads %s %s in minor units", (text, currency, amount) => {
    expect(readAmount(text, currency)).toBe(amount);
  });

  it.each(["0", "0.00", "-5", "(5.00)", "0,000.0"])("refuses %s as not above zero", (text) => {
    expect(readAmount(text, "USD")).toBe("The amount must be greater than 0");
  });

  it.each(["", "abc", "1,50", "12,3456", "1.234", "$5", "1e3"])("refuses %s as not a number", (text) => {
    expect(readAmount(text, "USD")).toBe("The amount must be a number with at most 2 decimals");
  });

  it("refuses decimals in a zero-decimal currency and amounts too large to hold", () => {
    expect(readAmount("5.5", "JPY")).toBe("The amount must be a number with no decimals");
    expect(readAmount("9".repeat(20), "USD")).toBe("The amount is too large");
  });
});

describe("checkRows", () => {
  it("trims text, fills a blank currency and allows a blank reference and payer", () => {
    const { records, skipped } = checkRows(
      [row(2, { reference: " ", payer: "" }), row(3, { currency: " sgd ", reference: " R " })],
      settings,
      NOW,
    );
    expect(skipped).toEqual([]);
    expect(records.map(({ row, amount, currency, reference, payer }) => [row, amount, currency, reference, payer])).toEqual([
      [2, 1050, "USD", "", ""],
      [3, 1050, "SGD", "R", "Acme"],
    ]);
  });

  it("lists every reason a row is skipped, keeping the valid rows", () => {
    const long = "x".repeat(201);
    const { records, skipped } = checkRows(
      [row(2, { date: "nope", amount: "-1", reference: long, payer: long }), row(3, { date: "2027-01-01" }), row(4, { currency: "XXX" }), row(5)],
      settings,
      NOW,
    );
    expect(records.map((record) => record.row)).toEqual([5]);
    expect(skipped).toEqual([
      {
        row: 2,
        reasons: [
          "The date is not a real YYYY-MM-DD date",
          "The amount must be greater than 0",
          "The reference is longer than 200 characters",
          "The payer is longer than 200 characters",
        ],
      },
      { row: 3, reasons: ["The date cannot be in the future"] },
      { row: 4, reasons: ["The currency is not supported"] },
    ]);
  });

  it("keeps identical rows apart and gives the same file the same fingerprints", () => {
    const file = [row(2), row(3), row(4, { amount: "11" })];
    const first = checkRows(file, settings, NOW).records.map((record) => record.fingerprint);
    expect(new Set(first).size).toBe(3);
    expect(checkRows(file, settings, NOW).records.map((record) => record.fingerprint)).toEqual(first);
  });
});
