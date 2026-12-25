import { conversionMessage, convertOptions, removeConvertedLines } from "./line-conversion";
import { EMPTY_LINE_ITEM, type LineItem } from "./line-items";

const typed: LineItem = { description: "Typed", quantity: "1", unitPrice: "2" };
const line: LineItem = { description: "Built", quantity: "3", unitPrice: "4" };
const built = { id: "a", label: "Week 1", detail: "d", line };
const failing = { id: "b", label: "Week 2", detail: "d", problem: "no rate" };
const text = {
  buttonLabel: "Add",
  nothingSelectedText: "None",
  addedText: "Added",
  presentText: "Present",
  failedText: "Failed",
  removedText: "Removed",
};

describe("convertOptions", () => {
  it("keeps typed rows, drops blank ones and marks each new line with its record", () => {
    const result = convertOptions([{ ...EMPTY_LINE_ITEM }, typed, { ...EMPTY_LINE_ITEM }], [built, failing]);
    expect(result).toEqual({
      rows: [typed, { ...line, sourceId: "a" }],
      added: 1,
      present: 0,
      failed: [{ label: "Week 2", problem: "no rate" }],
    });
  });

  it("adds nothing twice, also for an edited line, and leaves the rows as they are", () => {
    const rows = [{ ...line, description: "Edited", sourceId: "a" }, { ...EMPTY_LINE_ITEM }];
    expect(convertOptions(rows, [built])).toEqual({ rows, added: 0, present: 1, failed: [] });
  });

  it("adds a line again when its row was emptied", () => {
    const emptied = { ...EMPTY_LINE_ITEM, sourceId: "a" };
    expect(convertOptions([emptied], [built]).rows).toEqual([{ ...line, sourceId: "a" }]);
  });
});

describe("conversionMessage", () => {
  it("states what was added, what was there and what failed", () => {
    expect(conversionMessage(text, { rows: [], added: 0, present: 0, failed: [] }, "en")).toBe("Added: 0.");
    const failed = [{ label: "W2", problem: "x" }, { label: "W3", problem: "y" }];
    expect(conversionMessage(text, { rows: [], added: 2, present: 1, failed }, "en")).toBe("Added: 2. Present: 1. Failed: W2 (x); W3 (y).");
  });
});

describe("removeConvertedLines", () => {
  it("keeps only typed rows and counts the others", () => {
    expect(removeConvertedLines([typed, { ...line, sourceId: "a" }])).toEqual({ rows: [typed], removed: 1 });
  });
});
