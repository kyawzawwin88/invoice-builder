// @vitest-environment node
import { englishText, problemText, storedText } from "./problem";
import { EXPORT_ERRORS } from "./messages/export";
import { FIELD_ERRORS } from "./messages/field-errors";
import { IMPORT_ERRORS } from "./messages/import-errors";
import { SYNC_ERRORS } from "./messages/sync-errors";
import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

const my = { language: "my", term: "client" } as const;
const client = { language: "en", term: "client" } as const;
const stored = { language: "en", term: "customer" } as const;
const ALL = [FIELD_ERRORS, IMPORT_ERRORS, EXPORT_ERRORS, SYNC_ERRORS];

describe("problemText", () => {
  const duplicate = { key: "duplicateName", values: { name: "Acme" } } as const;

  it("names the people billed with the app's term", () => {
    expect(englishText(FIELD_ERRORS, duplicate)).toBe('A customer named "Acme" already exists');
    expect(problemText(FIELD_ERRORS, duplicate, client)).toBe('A client named "Acme" already exists');
    expect(problemText(FIELD_ERRORS, { key: "nameRequired" }, my)).toBe("အမည် ဖြည့်ရန် လိုအပ်ပါသည်");
  });
});

describe("storedText", () => {
  const name = englishText(FIELD_ERRORS, { key: "duplicateName", values: { name: "A; B" } });

  it("leaves stored English alone in a customer app", () => {
    for (const text of [name, englishText(SYNC_ERRORS, { key: "notCreated" })]) {
      expect(storedText(ALL, text, stored)).toBe(text);
    }
  });

  it("uses the app's term in English and in Burmese", () => {
    expect(storedText(ALL, name, client)).toBe('A client named "A; B" already exists');
    expect(storedText(ALL, "The customer could not be updated.", my)).toBe("ကလိုင်းယင့် ကို ပြင်ဆင်၍ မရပါ။");
  });

  // The texts the Go worker answers with (packages/go/customer-csv).
  it.each([
    "The file is larger than 500 KB. Split it into smaller files.",
    "The file has a quoted value that is never closed. Check the quotes and try again.",
    "The file needs a header row and at least one customer row.",
    "The file has more than 1000 customer rows. Split it into smaller files.",
    "The file could not be read",
    "The file is too large to import. Split it into smaller files.",
    "There are too many customers to export at once. Narrow the list with a filter.",
  ])("knows the worker's reason %s", (reason) => {
    expect(storedText([IMPORT_ERRORS, EXPORT_ERRORS], reason, my)).not.toBe(reason);
  });

  it("translates joined and wrapped reasons", () => {
    expect(storedText(ALL, "Name is required; Country is required", my)).toBe(
      "အမည် ဖြည့်ရန် လိုအပ်ပါသည်; နိုင်ငံ ဖြည့်ရန် လိုအပ်ပါသည်",
    );
    const synced = englishText(SYNC_ERRORS, { key: "alreadySynced", values: { reasons: name, provider: "Xero" } });
    expect(storedText(ALL, synced, client)).toBe(
      'A client named "A; B" already exists. It was already synced from another Xero record.',
    );
  });

  const synced = ". It was already synced from another ";
  // Shows where the text is split: the wrapped sentence is translated, the text before it is kept.
  const wrapped = defineMessages(
    { alreadySynced: `{reasons}${synced}{provider} record.`, reason: "Name is required" },
    { alreadySynced: "{reasons}|{provider}", reason: "named" },
  );

  it.each([
    ["no reasons", `${synced}Xero record.`, "|Xero"],
    ["an empty record name", `${synced} record.`, "|"],
    ["joined reasons", `Name is required; Odd${synced}Xero record.`, "named; Odd|Xero"],
    ["line breaks", `One\nTwo${synced}Xe\nro record.`, "One\nTwo|Xe\nro"],
    ["a repeated sentence", `A${synced}B record.${synced}C record.`, "A|B|C"],
    ["a last phrase with no record of its own", `A${synced}B${synced}record.`, `A|B${synced.trimEnd()}`],
  ])("splits a wrapped reason with %s", (_name, text, expected) => {
    expect(storedText([wrapped], text, my)).toBe(expected);
  });

  it.each([
    `${synced}record.`,
    `A${synced}record.`,
    `A${synced}Xero record`,
    `A${synced}Xero record. Later`,
    "A record.",
    " record.",
    "",
  ])("does not treat %j as wrapped", (text) => {
    expect(storedText([wrapped], text, my)).toBe(text);
  });

  // A backtracking expression needs many minutes for this and fails the test's time limit.
  it.each(["", " record."])("stays linear on a repeated phrase ending %j", (ending) => {
    const text = synced.repeat(100_000) + ending;
    const last = synced.repeat(99_999);
    expect(storedText(ALL, text, client)).toBe(text);
    expect(storedText([wrapped], text, my)).toBe(ending ? `${last}|` : text);
  });

  it("says customer when the page names no term", () => {
    expect(storedText(ALL, name, { language: "en", term: "customer" })).toBe(name);
  });

  it("shows an unknown message as stored", () => {
    for (const text of ["Something else", "Odd. It was already synced from another Xero record."]) {
      expect(storedText([FIELD_ERRORS], text, my)).toBe(text);
    }
  });
});
