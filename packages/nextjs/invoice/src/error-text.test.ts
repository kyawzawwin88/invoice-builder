import type { BillingText } from "./billing";
import { billingErrors } from "./billing";
import { errorText, errorTexts, type ErrorMessage } from "./error-text";
import { issueTexts } from "./issue-texts";
import { ERROR_MESSAGES } from "./messages/errors";
import type { InvoiceDoc, InvoiceStore } from "./store";

const my = { language: "my", term: "client" } as const;
const en = { language: "en", term: "client" } as const;

describe("errorText", () => {
  it("keeps the English wording of every refusal", () => {
    const values = { max: 200, number: "INV-1", line: 1, amount: "$3.00", digits: 2 };
    const shown = Object.keys(ERROR_MESSAGES.en).map((key) => [key, errorText({ key, values } as ErrorMessage, { language: "en", term: "customer" })]);
    expect(Object.fromEntries(shown)).toEqual({
      sellerNameRequired: "Seller name is required",
      sellerNameLong: "Seller name must be at most 200 characters",
      sellerAddressRequired: "Seller billing address is required",
      sellerAddressLong: "Seller billing address must be at most 200 characters",
      chooseCustomer: "Choose a customer",
      ownCustomer: "Choose one of your customers",
      chooseCurrency: "Choose a currency from the list",
      paymentDays: "Enter a whole number of days from 0 to 200",
      addressRequired: "Billing address is required",
      addressLong: "Billing address must be at most 200 characters",
      taxRate: "Enter a percentage from 0 to 200 with at most 2 decimals",
      chooseLanguage: "Choose a language from the list",
      chooseReminder: "Choose a reminder schedule from the list",
      noLines: "Add at least one line item",
      descriptionRequired: "Description is required",
      descriptionLong: "Description must be at most 200 characters",
      quantity: "Enter a quantity greater than 0 with at most 2 decimals",
      unitPrice: "Enter a unit price of 0 or more with at most 2 decimals",
      billedOnInvoice: "Already billed on invoice INV-1. Delete this line to issue.",
      billedElsewhere: "Already billed on another invoice. Delete this line to issue.",
      repeatedSource: "Same source as line item 1. Delete one of the two lines to issue.",
      amountAboveBalance: "The amount is more than the remaining balance of $3.00",
      amountWhole: "Enter an amount greater than 0 with no decimals",
      amountDecimals: "Enter an amount greater than 0 with at most 2 decimals",
      invalidDate: "Enter a valid date",
      beforeIssue: "The date cannot be before the issue date",
      futureDate: "The date cannot be in the future",
      referenceRequired: "Reference is required",
      referenceLong: "Reference must be at most 200 characters",
      chooseSettlement: "Choose a settlement currency",
      settlementFromList: "Choose a settlement currency from the list",
      settlementOther: "Choose a currency other than the invoice currency",
      rate: "Enter a rate greater than 0 with at most 10 digits before and 8 after the decimal point",
      rateDateRequired: "Enter the rate date",
      rateDateFuture: "The rate date cannot be in the future",
      reasonRequired: "Reason is required",
      reasonLong: "Reason must be at most 200 characters",
      pdfNotFound: "Invoice not found.",
      pdfDraft: "Issue the invoice before generating its PDF.",
      pdfVoid: "A void invoice has no PDF.",
      pdfIncomplete: "This invoice was issued without the stored details a PDF needs.",
      pdfRequestFailed: "The PDF could not be requested. Try again.",
      emailDraft: "Issue the invoice before emailing it.",
      emailVoid: "A void invoice cannot be emailed.",
      emailNotReady: "Generate the PDF first, then send the invoice.",
      pdfQueueFailed: "The PDF could not be queued.",
      pdfTooLarge: "The invoice is too large to turn into a PDF.",
      pdfRenderFailed: "The invoice could not be turned into a PDF.",
      pdfTimedOut: "The PDF took too long.",
    });
  });
});

describe("errorText wording", () => {
  it("words a key, a key with values and the app's term", () => {
    expect(errorText("chooseCustomer", en)).toBe("Choose a client");
    expect(errorText({ key: "referenceLong", values: { max: 100 } }, en)).toContain("100");
    expect(errorText("sellerNameRequired", my)).toBe("ရောင်းသူအမည် ဖြည့်ရန် လိုအပ်သည်");
  });

  it("takes an app's own words in the chosen language", () => {
    expect(errorText({ en: "Taken", my: "ယူပြီး" }, my)).toBe("ယူပြီး");
    expect(errorTexts({ a: { en: "Taken", my: "ယူပြီး" } }, en)).toEqual({ a: "Taken" });
  });

  it("words every issue of an invoice", () => {
    const issues = { errors: { lineItems: "noLines" }, lineItemErrors: { 2: { quantity: "quantity" } } } as const;
    expect(issueTexts(issues, en)).toEqual({
      errors: { lineItems: errorText("noLines", en) },
      lineItemErrors: { 2: { quantity: errorText("quantity", en) } },
    });
  });
});

describe("billing words an app supplies", () => {
  const repeated: InvoiceDoc["lineItems"] = [
    { description: "a", quantity: 1, unitPrice: 1, sourceId: "s" },
    { description: "b", quantity: 1, unitPrice: 1, sourceId: "s" },
  ];
  const store = { findBilled: async () => new Map<string, string | undefined>() } as unknown as InvoiceStore;
  const found = (text: BillingText) =>
    billingErrors(store, { ownerId: "u1", lineItems: repeated } as InvoiceDoc, text);

  it("shows English-only words in every language", async () => {
    const errors = await found({ billed: () => "Billed", repeated: () => "Twice" });
    expect(errorText(errors[1].description!, my)).toBe("Twice");
  });

  it("shows the words for the chosen language", async () => {
    const errors = await found({ billed: () => "Billed", repeated: () => ({ en: "Twice", my: "နှစ်ခါ" }) });
    expect(errorText(errors[1].description!, my)).toBe("နှစ်ခါ");
  });
});

describe("billing words for a source billed elsewhere", () => {
  const lineItems = [{ description: "a", quantity: 1, unitPrice: 1, sourceId: "s" }];
  const found = async (number: string | undefined, text?: BillingText) => {
    const store = { findBilled: async () => new Map([["s", number]]) } as unknown as InvoiceStore;
    const errors = await billingErrors(store, { ownerId: "u1", lineItems } as InvoiceDoc, text);
    return errorText(errors[0].description!, en);
  };

  it("shows the app's words", async () => {
    const text = { billed: (number?: string) => `Billed on ${number}`, repeated: () => "Twice" };
    await expect(found("INV-1", text)).resolves.toBe("Billed on INV-1");
  });

  it("has words for an invoice without a number", async () => {
    await expect(found(undefined)).resolves.toBe("Already billed on another invoice. Delete this line to issue.");
  });
});
