import { translateStored } from "./stored";
import { defineMessages } from "./translate";

const KNOWN = defineMessages(
  { plain: "It failed (badly).", filled: "The file has more than {max} rows for {noun}." },
  { plain: "မအောင်မြင်ပါ", filled: "{noun} အတွက် {max} ကြောင်းထက် များသည်" },
);

describe("translateStored", () => {
  it("translates a known message, carrying its values over", () => {
    expect(translateStored(KNOWN, "my", "It failed (badly).")).toBe("မအောင်မြင်ပါ");
    expect(translateStored(KNOWN, "my", "The file has more than 1000 rows for payment.")).toBe(
      "payment အတွက် 1000 ကြောင်းထက် များသည်",
    );
  });

  it("shows English and unknown messages as stored", () => {
    expect(translateStored(KNOWN, "en", "It failed (badly).")).toBe("It failed (badly).");
    expect(translateStored(KNOWN, "my", "It failed badly.")).toBe("It failed badly.");
  });
});

/** The values each placeholder of `template` takes from `stored`, or "unknown" when it does not match. */
function matched(template: string, stored: string): string {
  const names = [...new Set([...template.matchAll(/\{(\w+)\}/g)].map(([, name]) => name))];
  const catalog = defineMessages({ only: template }, { only: names.map((name) => `[{${name}}]`).join("") || "known" });
  const text = translateStored(catalog, "my", stored);
  return text === stored ? "unknown" : text;
}

describe("translateStored template values", () => {
  it.each([
    ["Done.", "Done.", "known"],
    ["Done.", "Done. ", "unknown"],
    ["Done.", "Not Done.", "unknown"],
    ["Row {a} failed.", "Row 1. 2 failed.", "[1. 2]"],
    ["Row {a} failed.", "Line 1 failed.", "unknown"],
    ["Row {a} failed.", "Row 1 passed.", "unknown"],
    ["{a} is taken", "Acme is taken", "[Acme]"],
    ["Unknown {a}", "Unknown tag", "[tag]"],
    ["{a}", "line one\nline two", "[line one\nline two]"],
    ["<{a}>", "<>", "[]"],
    ["{a}-{b}-{c}.", "1-2-3-4.", "[1][2][3-4]"],
    ["{a}-{b}.", "1.2.", "unknown"],
    ["{a}{b}!", "xy!", "[][xy]"],
    ["{a} of {b}", "1 of 2 of 3", "[1][2 of 3]"],
    ["{a} and {a}.", "one and two.", "[two]"],
    ["ab{a}ba", "aba", "unknown"],
    ["{a}ab{b}ba", "aba", "unknown"],
    ["{a}ab{b}ba", "abba", "[][]"],
  ])("reads %j from %j", (template, stored, expected) => {
    expect(matched(template, stored)).toBe(expected);
  });

  it("uses the first template that matches", () => {
    const catalog = defineMessages({ wide: "{a} failed", narrow: "Sync failed" }, { wide: "first {a}", narrow: "second" });
    expect(translateStored(catalog, "my", "Sync failed")).toBe("first Sync");
  });

  // A backtracking expression needs many minutes for this and fails the test's time limit.
  it.each(["", " record."])("stays linear on a repeated phrase ending %j", (ending) => {
    const repeated = ". It was already synced from another ".repeat(100_000);
    const template = "{a}. It was already synced from another {b} record.";
    const expected = ending ? `[][${repeated.slice(". It was already synced from another ".length)}]` : "unknown";
    expect(matched(template, repeated + ending)).toBe(expected);
  });
});
