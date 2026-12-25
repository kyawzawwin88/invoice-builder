import {
  MAX_IMPORT_BYTES,
  readImportHeaders,
  readMapping,
  reportCsv,
  suggestMapping,
} from "./import";
import { LABELS } from "./validation";

describe("readImportHeaders", () => {
  it("names the rows of the caller's file", () => {
    expect(readImportHeaders("", "payment")).toEqual({
      ok: false,
      error: "The file needs a header row and at least one payment row.",
      problem: { key: "noPaymentRows" },
    });
  });

  it("returns the trimmed headers of the first row", () => {
    expect(readImportHeaders(" Name ,Billing email\nAcme,a@acme.test\n")).toEqual({
      ok: true,
      headers: ["Name", "Billing email"],
    });
  });

  it.each([
    ["x".repeat(MAX_IMPORT_BYTES + 1), "larger than 500 KB"],
    ["é".repeat(MAX_IMPORT_BYTES / 2 + 1), "larger than 500 KB"],
    ['"b', "never closed"],
    ["", "header row and at least one customer row"],
  ])("refuses a file with a clear error: %#", (text, error) => {
    const result = readImportHeaders(text);
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain(error);
  });

  it("leaves the rows after the header, and any quote problem in them, to the worker", () => {
    expect(readImportHeaders('name\n"never closed').ok).toBe(true);
    expect(readImportHeaders("name").ok).toBe(true);
  });
});

describe("suggestMapping", () => {
  it("matches field names and labels ignoring case and punctuation, each field once", () => {
    expect(
      suggestMapping(["NAME", "billing_email", "Billing email", "Notes", "Default currency"], LABELS),
    ).toEqual(["name", "billingEmail", "", "", "defaultCurrency"]);
  });
});

describe("readMapping", () => {
  const form = (entries: Record<string, string>) => {
    const data = new FormData();
    Object.entries(entries).forEach(([key, value]) => data.set(key, value));
    return data;
  };

  it("reads a field per column and ignores unknown values", () => {
    expect(readMapping(form({ "map-0": "name", "map-1": "bogus" }), 3)).toEqual(["name", "", ""]);
  });

  it("refuses two columns for one field", () => {
    expect(readMapping(form({ "map-0": "name", "map-1": "name" }), 2)).toBeNull();
  });
});

describe("reportCsv", () => {
  it("lists each skipped row with its reasons", () => {
    const row = { name: "A", billingEmail: "", status: "invalid" as const };
    expect(
      reportCsv([
        { ...row, row: 2, reasons: ["Name is required", "Enter a valid email address"] },
        { ...row, row: 5, reasons: ['A customer named "A, B" already exists'] },
      ]),
    ).toBe(
      'row,reason\r\n2,Name is required; Enter a valid email address\r\n5,"A customer named ""A, B"" already exists"\r\n',
    );
  });
});
