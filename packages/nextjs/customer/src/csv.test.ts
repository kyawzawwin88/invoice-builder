import { csvField, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("reads rows with LF, CRLF, and CR line breaks and no final break", () => {
    expect(parseCsv("a,b\nc,d\r\ne,f\rg,h")).toEqual([
      ["a", "b"],
      ["c", "d"],
      ["e", "f"],
      ["g", "h"],
    ]);
  });

  it("drops a byte order mark and blank lines, and keeps empty cells", () => {
    expect(parseCsv("\uFEFFa,,c\n\n,,\n")).toEqual([
      ["a", "", "c"],
      ["", "", ""],
    ]);
  });

  it("reads quoted commas, doubled quotes, and line breaks", () => {
    expect(parseCsv('"Acme, Inc.","say ""hi""","two\nlines"\n')).toEqual([
      ["Acme, Inc.", 'say "hi"', "two\nlines"],
    ]);
  });

  it("keeps a quote that is not at the start of a field", () => {
    expect(parseCsv('5" pipe,x')).toEqual([['5" pipe', "x"]]);
  });

  it("returns an empty table for empty text", () => {
    expect(parseCsv("")).toEqual([]);
  });

  it("rejects a quote that is never closed", () => {
    expect(parseCsv('a,"b\nc')).toBeNull();
  });
});

describe("csvField", () => {
  it("quotes only values that need it", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField('a,"b"')).toBe('"a,""b"""');
    expect(csvField("x\ny")).toBe('"x\ny"');
  });
});
