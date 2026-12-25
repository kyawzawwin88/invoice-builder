import { mappingError, readMapping, suggestMapping } from "./fields";

describe("suggestMapping", () => {
  it("maps headers that name a field, each once", () => {
    expect(suggestMapping(["Date", "AMOUNT", "date", "Memo"])).toEqual(["date", "amount", "", ""]);
  });
});

describe("readMapping", () => {
  it("reads the posted field of each column and ignores anything else", () => {
    const form = new FormData();
    form.set("map-0", "payer");
    form.set("map-1", "password");
    expect(readMapping(form, 3)).toEqual(["payer", "", ""]);
  });
});

describe("mappingError", () => {
  it("accepts date and amount, with other columns ignored", () => {
    expect(mappingError(["date", "", "amount", ""])).toBeUndefined();
  });

  it("refuses a field used twice", () => {
    expect(mappingError(["date", "amount", "amount"])).toBe("Map each field to one column only.");
  });

  it.each([[["date", "payer"]], [["amount"]]] as const)("requires date and amount: %s", (mapping) => {
    expect(mappingError(mapping)).toBe("Choose the date column and the amount column.");
  });
});
