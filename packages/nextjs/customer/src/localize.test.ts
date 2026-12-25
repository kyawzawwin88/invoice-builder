// @vitest-environment node
import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";
import { validateContact } from "./contacts";
import { duplicateWarnings } from "./duplicates";
import { localizeCustomerMessage } from "./known-messages";
import { englishMessage, localizeMessage } from "./localize";
import { limitMessage } from "./plan";
import { validateNote } from "./notes-tags";
import { EMPTY_VALUES, validateCustomer } from "./validation";

const my = { language: "my", term: "client" } as const;
const client = { language: "en", term: "client" } as const;
const stored = { language: "en", term: "customer" } as const;

describe("localizeCustomerMessage", () => {
  it("returns every stored English message unchanged for an English customer app", () => {
    const checked = validateCustomer({ ...EMPTY_VALUES, defaultTaxRate: "x" });
    const contact = validateContact({ name: "", email: "x", role: "", recipient: "bad" });
    const messages = [
      ...(checked.ok ? [] : Object.values(checked.errors)),
      ...(contact.ok ? [] : Object.values(contact.errors)),
      limitMessage({ plan: "free", planLabel: "Free", limit: 25 }),
    ];
    expect(messages.length).toBeGreaterThan(4);
    for (const message of messages) {
      expect(localizeCustomerMessage(message, stored)).toBe(message);
    }
  });

  it("translates a fresh error and uses the app's term", () => {
    const note = validateNote("");
    expect(note.ok ? "" : localizeCustomerMessage(note.error, my)).toBe("မှတ်စု ဖြည့်ရန် လိုအပ်ပါသည်");
    expect(localizeCustomerMessage("The customer could not be updated.", client)).toBe("The client could not be updated.");
    expect(localizeCustomerMessage("The customer could not be updated.", my)).toBe("အမှုသည် ကို ပြင်ဆင်၍ မရပါ။");
  });

  it("keeps the values of a message, and translates joined reasons", () => {
    const [name] = Object.values(
      duplicateWarnings(
        [{ name: "A; B (archived)", billingEmail: "a@b.test", _id: { toHexString: () => "1" } } as never],
        { name: "a; b (archived)", billingEmail: "z@b.test" },
      ),
    );
    expect(localizeCustomerMessage(name, client)).toBe('A client named "A; B (archived)" already exists');
    expect(localizeCustomerMessage("Name is required; Country is required", my)).toBe(
      "အမည် ဖြည့်ရန် လိုအပ်ပါသည်; နိုင်ငံ ဖြည့်ရန် လိုအပ်ပါသည်",
    );
    const synced = `${name}. It was already synced from another Xero record.`;
    expect(localizeCustomerMessage(synced, client)).toBe(
      'A client named "A; B (archived)" already exists. It was already synced from another Xero record.',
    );
  });

  it("shows an unknown message as stored", () => {
    expect(localizeCustomerMessage("Something else", my)).toBe("Something else");
    const composite = "Odd. It was already synced from another Xero record.";
    expect(localizeCustomerMessage(composite, client)).toBe(composite);
    expect(localizeCustomerMessage("Name is required; Something else", my)).toBe("Name is required; Something else");
  });
});

describe("localizeMessage", () => {
  it("prefers the longest template that matches", () => {
    const catalog = defineMessages({ any: "{x} failed", exact: "Upload failed" }, { any: "{x} a", exact: "b" });
    expect(localizeMessage(catalog, "Upload failed", my)).toBe("b");
    expect(localizeMessage(catalog, "Job failed", my)).toBe("Job a");
    expect(englishMessage(catalog, "any", { x: "Sync" })).toBe("Sync failed");
  });
});
