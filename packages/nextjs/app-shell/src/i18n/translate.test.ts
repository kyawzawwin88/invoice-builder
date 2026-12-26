import { TERM_PLACEHOLDERS, TERMS } from "./terms";
import { defineMessages, translator } from "./translate";

const messages = defineMessages(
  { plain: "Save", named: "Remove {name}?", count: "{count} of {total}", who: "{Term}, {Terms}, {term}, {terms}" },
  { plain: "သိမ်းရန်", named: "{name} ကို ဖယ်မလား။", count: "{total} ခုအနက် {count} ခု", who: "{Term}၊ {Terms}၊ {term}၊ {terms}" },
);

describe("translator", () => {
  it("reads the message of the locale's language", () => {
    expect(translator(messages, { language: "en" })("plain")).toBe("Save");
    expect(translator(messages, { language: "my" })("plain")).toBe("သိမ်းရန်");
  });

  it("fills values wherever each language puts them", () => {
    expect(translator(messages, { language: "en" })("named", { name: "Ann" })).toBe("Remove Ann?");
    expect(translator(messages, { language: "my" })("count", { count: 1, total: 2 })).toBe("2 ခုအနက် 1 ခု");
  });

  it("inserts a value as it is, braces and all", () => {
    expect(translator(messages, { language: "en" })("named", { name: "{total} $&" })).toBe("Remove {total} $&?");
  });

  it("names the people the app bills in singular and plural", () => {
    expect(translator(messages, { language: "en", term: "client" })("who")).toBe("Client, Clients, client, clients");
    expect(translator(messages, { language: "en", term: "customer" })("who")).toBe("Customer, Customers, customer, customers");
    expect(translator(messages, { language: "my", term: "client" })("who")).toBe("ကလိုင်းယင့်၊ ကလိုင်းယင့်များ၊ ကလိုင်းယင့်၊ ကလိုင်းယင့်များ");
    expect(translator(messages, { language: "my", term: "customer" })("who")).toContain("ဖောက်သည်များ");
  });

  it("throws rather than show a placeholder that has no value", () => {
    expect(() => translator(messages, { language: "en" })("who")).toThrow("No value for {Term}");
    // @ts-expect-error a message with a placeholder needs its value
    expect(() => translator(messages, { language: "en" })("named")).toThrow("No value for {name}");
  });

  it("types a missing Burmese message as an error", () => {
    // @ts-expect-error `b` has no Burmese message
    const partial = defineMessages({ a: "A", b: "B" }, { a: "က" });
    expect(partial.my).toEqual({ a: "က" });
  });

  it("has every term form in both languages", () => {
    for (const language of ["en", "my"] as const) {
      for (const term of ["client", "customer"] as const) {
        for (const form of TERM_PLACEHOLDERS) expect(TERMS[language][term][form]).toBeTruthy();
      }
    }
  });
});
