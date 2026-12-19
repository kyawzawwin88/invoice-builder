import {
  mapRows,
  MAX_IMPORT_CHARS,
  MAX_IMPORT_ROWS,
  readImportFile,
  readMapping,
  reportCsv,
  suggestMapping,
} from "./import";
import { LABELS } from "./validation";

describe("readImportFile", () => {
  it("returns the trimmed headers and the data rows", () => {
    expect(readImportFile(" Name ,Billing email\nAcme,a@acme.test\n")).toEqual({
      ok: true,
      headers: ["Name", "Billing email"],
      rows: [["Acme", "a@acme.test"]],
    });
  });

  it.each([
    ["x".repeat(MAX_IMPORT_CHARS + 1), "larger than 500 KB"],
    ['a\n"b', "never closed"],
    ["name", "header row and at least one customer row"],
    ["name\n" + "x\n".repeat(MAX_IMPORT_ROWS + 1), "more than 1000 customer rows"],
  ])("refuses a file with a clear error: %#", (text, error) => {
    const result = readImportFile(text);
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain(error);
  });

  it("accepts exactly the row limit", () => {
    expect(readImportFile("name\n" + "x\n".repeat(MAX_IMPORT_ROWS)).ok).toBe(true);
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

describe("mapRows", () => {
  it("fills mapped fields, defaults the rest, and tolerates short rows", () => {
    const [full, short] = mapRows(
      [["Acme", "a@acme.test", "EUR"], ["Beta"]],
      ["name", "billingEmail", "defaultCurrency", ""],
    );
    expect(full).toMatchObject({ name: "Acme", billingEmail: "a@acme.test", defaultCurrency: "EUR" });
    expect(short).toMatchObject({ name: "Beta", billingEmail: "", defaultCurrency: "USD" });
  });

  it("uses the default currency for a blank cell", () => {
    expect(mapRows([["Acme", " "]], ["name", "defaultCurrency"])[0].defaultCurrency).toBe("USD");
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
