import {
  MAX_NOTE_LENGTH,
  MAX_TAG_LENGTH,
  hasTag,
  readTextField,
  sameTag,
  validateNote,
  validateTag,
  workspaceTags,
} from "./notes-tags";

describe("validateNote and validateTag", () => {
  it("trims the text", () => {
    expect(validateNote("  call Ann  ")).toEqual({ ok: true, value: "call Ann" });
    expect(validateTag("  VIP ")).toEqual({ ok: true, value: "VIP" });
  });

  it("rejects empty and whitespace-only text", () => {
    expect(validateNote("")).toEqual({ ok: false, error: { key: "noteRequired" } });
    expect(validateNote(" \n\t ")).toEqual({ ok: false, error: { key: "noteRequired" } });
    expect(validateTag("   ")).toEqual({ ok: false, error: { key: "tagRequired" } });
  });

  it("accepts the maximum length and rejects one more", () => {
    expect(validateNote("n".repeat(MAX_NOTE_LENGTH)).ok).toBe(true);
    expect(validateNote("n".repeat(MAX_NOTE_LENGTH + 1))).toEqual({
      ok: false,
      error: { key: "noteTooLong", values: { max: 2000 } },
    });
    expect(validateTag("t".repeat(MAX_TAG_LENGTH)).ok).toBe(true);
    expect(validateTag("t".repeat(MAX_TAG_LENGTH + 1))).toEqual({
      ok: false,
      error: { key: "tagTooLong", values: { max: 40 } },
    });
  });
});

describe("readTextField", () => {
  it("reads text and treats a missing or file field as empty", () => {
    const data = new FormData();
    data.set("a", "hello");
    data.set("f", new File(["x"], "x.txt"));
    expect(readTextField(data, "a")).toBe("hello");
    expect(readTextField(data, "f")).toBe("");
    expect(readTextField(data, "missing")).toBe("");
  });
});

describe("tag matching", () => {
  it("ignores case and surrounding space", () => {
    expect(sameTag(" VIP", "vip ")).toBe(true);
    expect(sameTag("vip", "late")).toBe(false);
    expect(hasTag(["Late", "VIP"], "vip")).toBe(true);
    expect(hasTag(["Late"], "vip")).toBe(false);
    expect(hasTag(undefined, "vip")).toBe(false);
  });

  it("lists each workspace tag once, first spelling, sorted", () => {
    expect(
      workspaceTags([{ tags: ["vip", "Late"] }, {}, { tags: ["VIP", "alpha"] }]),
    ).toEqual(["alpha", "Late", "vip"]);
  });
});
