import { readSetupFields, validateSetup } from "./validation";

describe("validateSetup", () => {
  it("accepts a provider token with explicit consent", () => {
    expect(validateSetup({ setupToken: " tok_visa ", consent: "on" })).toEqual({
      ok: true,
      setupToken: "tok_visa",
    });
  });

  it("requires consent and a token, and refuses a card number", () => {
    expect(validateSetup({ setupToken: "tok_visa", consent: "" })).toEqual({
      ok: false,
      errors: { consent: expect.any(String) },
    });
    expect(validateSetup({ setupToken: "4242 4242 4242 4242", consent: "on" })).toEqual({
      ok: false,
      errors: { setupToken: expect.any(String) },
    });
    const both = validateSetup({ setupToken: "", consent: "no" });
    expect(both.ok === false && Object.keys(both.errors)).toEqual(["setupToken", "consent"]);
  });
});

describe("readSetupFields", () => {
  it("reads text values and ignores files and missing fields", () => {
    const data = new FormData();
    data.set("setupToken", "tok_a");
    data.set("consent", new File(["x"], "x.txt"));
    expect(readSetupFields(data)).toEqual({ setupToken: "tok_a", consent: "" });
  });
});
