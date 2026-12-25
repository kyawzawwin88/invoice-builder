import { catalogProblems } from "./testing";

describe("catalogProblems", () => {
  it("accepts matching catalogs, whatever term form each language takes, and ignores other exports", () => {
    const catalogModule = {
      ok: { en: { a: "{Terms} of {name} {name}" }, my: { a: "{name} {term}" } },
      KEYS: ["a"],
      version: 1,
      nothing: null,
    };
    expect(catalogProblems(catalogModule)).toEqual([]);
  });

  it("reports missing keys, empty messages and placeholders that differ", () => {
    const catalogModule = {
      bad: {
        en: { onlyEn: "A", blank: " ", value: "{count}", noTerm: "{term}" },
        my: { onlyMy: "B", blank: "က", value: "{total}", noTerm: "က" },
      },
    };
    expect(catalogProblems(catalogModule)).toEqual([
      "bad.onlyEn: missing or empty in my",
      "bad.blank: missing or empty in en",
      "bad.value: placeholders differ",
      "bad.noTerm: placeholders differ",
      "bad.onlyMy: missing or empty in en",
    ]);
  });

  it("fails a module that exports no catalog", () => {
    expect(catalogProblems({ KEYS: ["a"] })).toEqual(["no catalog exported"]);
  });
});
