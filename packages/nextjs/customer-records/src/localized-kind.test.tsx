import { fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { optionTexts } from "@invoice-builder/nextjs-app-shell/vitest-select";
import { CONTRACT, PROJECT, type RecordKind } from "./definition";
import { untranslatedWords, wordsOf } from "./localized-kind";
import { RecordForm } from "./record-form";

const bare: RecordKind = {
  kind: "note",
  title: "Notes",
  noun: "note",
  fields: [{ name: "state", label: "State", type: "select", required: true, options: ["Open"] }],
};

describe("wordsOf", () => {
  it("has every word of the shared kinds", () => {
    expect([CONTRACT, PROJECT].flatMap(untranslatedWords)).toEqual([]);
  });

  it("keeps English for a kind without Burmese words, and reports what it lacks", () => {
    expect(wordsOf(bare, "my").field("state")).toBe("State");
    expect(wordsOf(bare, "my").option("Open")).toBe("Open");
    expect(untranslatedWords(bare)).toEqual(["note.title", "note.noun", "note.state", "note.Open"]);
  });

  it("refuses a partly translated kind", () => {
    const partial = { ...bare, my: { title: "က", noun: "ခ", fields: {} } };
    expect(() => wordsOf(partial, "my")).toThrow("note.state");
  });
});

describe("RecordForm in Burmese", () => {
  it("shows the field labels and the action's error as given", async () => {
    render(
      <LocaleProvider language="my" term="client">
        <RecordForm kind={PROJECT} action={async () => ({ error: "မှားနေသည်" })} initial={{ name: "", contract: "", status: "Active" }} idPrefix="p" submitLabel="Go" references={{}} />
      </LocaleProvider>,
    );
    expect(screen.getByLabelText("အမည်")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect((await screen.findByRole("alert")).textContent).toBe("မှားနေသည်");
  });

  it("labels the stored options", async () => {
    render(
      <LocaleProvider language="my" term="client">
        <RecordForm kind={PROJECT} action={async () => ({ saved: true })} initial={{ name: "", contract: "", status: "Active" }} idPrefix="p" submitLabel="Go" references={{}} />
      </LocaleProvider>,
    );
    expect(await optionTexts("အခြေအနေ")).toContain("ပြီးစီးသည်");
  });
});
