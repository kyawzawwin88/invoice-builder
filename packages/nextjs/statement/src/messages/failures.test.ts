import { failureText } from "./failures";

const clients = { language: "my", term: "client" } as const;

describe("failureText", () => {
  it("names the person billed with the app's term", () => {
    expect(failureText("Customer not found", { language: "en", term: "client" })).toBe("Client not found");
    expect(failureText("This customer has no email address to send the statement to", clients)).toContain("ဤကလိုင်းယင့်");
  });

  it("translates a stored failure and keeps an unknown one", () => {
    expect(failureText("The statement took too long", clients)).toContain("အချိန်ကြာလွန်း");
    expect(failureText("Missing required environment variable QSTASH_TOKEN", clients)).toContain("QSTASH_TOKEN မရှိပါ");
    expect(failureText("Something new", clients)).toBe("Something new");
    expect(failureText("The email could not be sent", { language: "en", term: "customer" })).toBe("The email could not be sent");
  });
});
