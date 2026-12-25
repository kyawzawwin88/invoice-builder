// @vitest-environment node
import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";
import { BILLING_TEXT } from "./billing";
import { ERROR_MESSAGES } from "./messages/errors";
import { translateMessage } from "./translate-message";
import { EMPTY_VALUES, validateInvoice } from "./validation";

const my = { language: "my", term: "client" } as const;
const client = { language: "en", term: "client" } as const;

describe("translateMessage", () => {
  it("names the app's term, and leaves customer wording as it was", () => {
    const result = validateInvoice(EMPTY_VALUES);
    const message = result.ok ? "" : result.errors.customerId!;
    expect(message).toBe("Choose a customer");
    expect(translateMessage(message, client)).toBe("Choose a client");
    expect(translateMessage(message, { language: "en" })).toBe(message);
    expect(translateMessage("Choose one of your customers", client)).toBe("Choose one of your clients");
    expect(translateMessage(message, my)).toBe("အမှုသည် ကို ရွေးပါ");
  });

  it("carries the values of a message into the translation", () => {
    expect(translateMessage(BILLING_TEXT.billed("INV-3"), my)).toContain("INV-3");
    expect(translateMessage(BILLING_TEXT.billed(undefined), my)).toBe(ERROR_MESSAGES.my.billedElsewhere);
    expect(translateMessage(BILLING_TEXT.repeated(2), my)).toContain("စာကြောင်း 2 ");
    expect(translateMessage("The amount is more than the remaining balance of $5.00", my)).toContain("$5.00");
  });

  it("finds every message that has no values from its stored English", () => {
    for (const [key, text] of Object.entries(ERROR_MESSAGES.en)) {
      if (!text.includes("{")) {
        expect(translateMessage(text, my)).toBe(ERROR_MESSAGES.my[key as keyof typeof ERROR_MESSAGES.my]);
      }
    }
  });

  it("looks up the app's own messages, and shows an unknown one as it is", () => {
    const app = defineMessages({ billed: "Timesheet on line {line}." }, { billed: "စာကြောင်း {line} ။" });
    expect(translateMessage("Timesheet on line 4.", my, app)).toBe("စာကြောင်း 4 ။");
    expect(translateMessage("Something else (x).", my, app)).toBe("Something else (x).");
    expect(translateMessage("", my)).toBe("");
  });
});
