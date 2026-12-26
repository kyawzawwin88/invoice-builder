// @vitest-environment node
import { untranslatedWords } from "@invoice-builder/nextjs-customer-records";
import { RECORD_KINDS } from "./record-kinds";

describe("RECORD_KINDS", () => {
  it("has Burmese words for every title, noun, field and option", () => {
    expect(RECORD_KINDS.flatMap(untranslatedWords)).toEqual([]);
  });
});
