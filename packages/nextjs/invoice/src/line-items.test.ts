import {
  addLineItem,
  isBlankLine,
  lineItemsOf,
  readLineItems,
  removeLineItem,
  updateLineItem,
  withoutSources,
  type LineItem,
} from "./line-items";

const a: LineItem = { description: "A", quantity: "1", unitPrice: "2" };
const b: LineItem = { description: "B", quantity: "3", unitPrice: "4" };

function formWith(value?: string) {
  const data = new FormData();
  if (value !== undefined) {
    data.set("lineItems", value);
  }
  return data;
}

describe("row operations", () => {
  it("appends an empty row", () => {
    expect(addLineItem([a])).toEqual([a, { description: "", quantity: "", unitPrice: "" }]);
  });

  it("updates only the indexed row", () => {
    expect(updateLineItem([a, b], 1, { quantity: "9" })).toEqual([a, { ...b, quantity: "9" }]);
  });

  it("removes only the indexed row", () => {
    expect(removeLineItem([a, b], 0)).toEqual([b]);
  });
});

describe("readLineItems", () => {
  it("parses submitted rows and drops extra keys", () => {
    expect(readLineItems(formWith(JSON.stringify([{ ...a, extra: 1 }, b])))).toEqual([a, b]);
  });

  it.each([
    ["missing", undefined],
    ["not JSON", "{oops"],
    ["not an array", "{}"],
    ["a bad row", JSON.stringify([a, { description: "x" }])],
    ["a null row", "[null]"],
    ["a numeric field", JSON.stringify([{ description: "x", quantity: 1, unitPrice: "2" }])],
  ])("returns no rows when input is %s", (_name, value) => {
    expect(readLineItems(formWith(value))).toEqual([]);
  });

  it("returns no rows for a file value", () => {
    const data = new FormData();
    data.set("lineItems", new File(["[]"], "x.json"));
    expect(readLineItems(data)).toEqual([]);
  });
});

describe("lineItemsOf", () => {
  it("is empty for a draft saved before line items existed", () => {
    expect(lineItemsOf({})).toEqual([]);
  });

  it("maps stored numbers back to form text", () => {
    expect(lineItemsOf({ lineItems: [{ description: "A", quantity: 2.5, unitPrice: 10 }] })).toEqual([
      { description: "A", quantity: "2.5", unitPrice: "10" },
    ]);
  });
});

describe("source marker", () => {
  it("is read from the form and from a stored line", () => {
    expect(readLineItems(formWith(JSON.stringify([{ ...a, sourceId: "r1" }])))).toEqual([{ ...a, sourceId: "r1" }]);
    expect(lineItemsOf({ lineItems: [{ description: "A", quantity: 1, unitPrice: 2, sourceId: "r1" }] })).toEqual([
      { ...a, sourceId: "r1" },
    ]);
  });

  it.each([
    ["a number", 7],
    ["an object", { $ne: null }],
    ["empty", ""],
    ["too long", "x".repeat(101)],
  ])("is dropped without losing the row when it is %s", (_name, sourceId) => {
    expect(readLineItems(formWith(JSON.stringify([{ ...a, sourceId }])))).toEqual([a]);
  });

  it("does not make a row count as typed", () => {
    expect(isBlankLine({ description: " ", quantity: "", unitPrice: "", sourceId: "r1" })).toBe(true);
  });

  it("is taken off lines that are shown or issued", () => {
    expect(withoutSources([{ description: "A", quantity: 1, unitPrice: 2, sourceId: "r1" }])).toEqual([
      { description: "A", quantity: 1, unitPrice: 2 },
    ]);
  });
});
