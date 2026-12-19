import {
  CURRENCIES,
  EMPTY_VALUES,
  FIELD_NAMES,
  MAX_ADDRESS_LENGTH,
  readFields,
  validateInvoice,
  type FieldValues,
} from "./validation";

const valid: FieldValues = {
  customerId: " c1 ",
  currency: "SGD",
  paymentTerms: "14",
  billingAddress: " 1 Main St\nSingapore ",
  taxRate: "7.5",
  language: "en",
  reminderSchedule: "after-7",
};

describe("readFields", () => {
  it("reads every field and turns missing or non-text entries into empty strings", () => {
    const data = new FormData();
    data.set("customerId", "c1");
    data.set("billingAddress", new File(["x"], "x.txt"));
    expect(Object.keys(readFields(data))).toEqual([...FIELD_NAMES]);
    expect(readFields(data)).toEqual({
      customerId: "c1",
      currency: "",
      paymentTerms: "",
      billingAddress: "",
      taxRate: "",
      language: "",
      reminderSchedule: "",
    });
  });
});

describe("validateInvoice", () => {
  it("trims and converts a valid draft", () => {
    expect(validateInvoice(valid)).toEqual({
      ok: true,
      value: {
        customerId: "c1",
        currency: "SGD",
        paymentTerms: 14,
        billingAddress: "1 Main St\nSingapore",
        taxRate: 7.5,
        language: "en",
        reminderSchedule: "after-7",
      },
    });
  });

  it("stores blank tax rate, language and reminder schedule as unset", () => {
    const result = validateInvoice({ ...valid, taxRate: " ", language: "", reminderSchedule: "" });
    expect(result.ok && result.value).toMatchObject({
      taxRate: null,
      language: null,
      reminderSchedule: null,
    });
  });

  it("accepts a tax rate from 0 to 100 with at most 2 decimals", () => {
    for (const rate of ["0", "100", "100.00", "12.5", "0.05"]) {
      const result = validateInvoice({ ...valid, taxRate: rate });
      expect(result.ok && result.value.taxRate).toBe(Number(rate));
    }
  });

  it("rejects a tax rate that is negative, over 100, too precise or not a number", () => {
    for (const rate of ["-1", "100.01", "101", "1.234", "abc", ".5", "5.", "1e2"]) {
      expect(validateInvoice({ ...valid, taxRate: rate })).toEqual({
        ok: false,
        errors: { taxRate: "Enter a percentage from 0 to 100 with at most 2 decimals" },
      });
    }
  });

  it("rejects a language or reminder schedule outside its list and accepts every preset", () => {
    expect(validateInvoice({ ...valid, language: "xx", reminderSchedule: "weekly" })).toEqual({
      ok: false,
      errors: {
        language: "Choose a language from the list",
        reminderSchedule: "Choose a reminder schedule from the list",
      },
    });
    for (const schedule of ["none", "on-due", "after-3", "after-7", "after-14"]) {
      const result = validateInvoice({ ...valid, reminderSchedule: schedule });
      expect(result.ok && result.value.reminderSchedule).toBe(schedule);
    }
  });

  it("accepts the bounds of payment terms and every listed currency", () => {
    for (const terms of ["0", "365"]) {
      expect(validateInvoice({ ...valid, paymentTerms: terms }).ok).toBe(true);
    }
    for (const currency of CURRENCIES) {
      expect(validateInvoice({ ...valid, currency }).ok).toBe(true);
    }
  });

  it("requires a customer and a billing address", () => {
    expect(validateInvoice(EMPTY_VALUES)).toEqual({
      ok: false,
      errors: { customerId: "Choose a customer", billingAddress: "Billing address is required" },
    });
  });

  it("rejects unknown currencies and bad payment terms", () => {
    for (const terms of ["", "-1", "1.5", "abc", "366"]) {
      expect(validateInvoice({ ...valid, paymentTerms: terms })).toEqual({
        ok: false,
        errors: { paymentTerms: "Enter a whole number of days from 0 to 365" },
      });
    }
    expect(validateInvoice({ ...valid, currency: "XXX" })).toEqual({
      ok: false,
      errors: { currency: "Choose a currency from the list" },
    });
  });

  it("limits the billing address length", () => {
    expect(
      validateInvoice({ ...valid, billingAddress: "a".repeat(MAX_ADDRESS_LENGTH) }).ok,
    ).toBe(true);
    expect(validateInvoice({ ...valid, billingAddress: "a".repeat(MAX_ADDRESS_LENGTH + 1) })).toEqual({
      ok: false,
      errors: { billingAddress: "Billing address must be at most 1000 characters" },
    });
  });
});
