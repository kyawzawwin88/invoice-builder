import { parseCsv } from "./csv";
import { suggestMapping } from "./import";
import { SAMPLE_CSV_FILENAME, SAMPLE_ROW, sampleCsv, sampleCsvHref } from "./sample-csv";
import { FIELD_NAMES, LABELS, validateCustomer } from "./validation";

describe("sample CSV", () => {
  it("has a header of every importer field label, mapped back to each field", () => {
    const [header] = parseCsv(sampleCsv()) ?? [];
    expect(header).toEqual(FIELD_NAMES.map((name) => LABELS[name]));
    expect(suggestMapping(header, LABELS)).toEqual([...FIELD_NAMES]);
  });

  it("holds an example row the importer's validation accepts", () => {
    const rows = parseCsv(sampleCsv()) ?? [];
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(FIELD_NAMES.map((name) => SAMPLE_ROW[name]));
    expect(validateCustomer(SAMPLE_ROW).ok).toBe(true);
  });

  it("is offered as a data URL that decodes to the file and names it customers-sample.csv", () => {
    expect(SAMPLE_CSV_FILENAME).toBe("customers-sample.csv");
    const href = sampleCsvHref();
    expect(href.startsWith("data:text/csv;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(href.slice(href.indexOf(",") + 1))).toBe(sampleCsv());
  });
});
