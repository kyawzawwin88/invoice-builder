import {
  CURRENCIES,
  EMPTY_VALUES,
  FIELD_NAMES,
  readConfirmed,
  readFields,
  validateCustomer,
  type FieldValues,
} from "./validation";

const valid: FieldValues = {
  name: "  Acme Ltd ",
  billingEmail: "billing@acme.test",
  line1: "1 Main St",
  line2: "",
  city: "Singapore",
  region: "",
  postalCode: "018956",
  country: "Singapore",
  taxId: "GST-123",
  defaultCurrency: "SGD",
  defaultPaymentTerms: "14",
  defaultTaxRate: "7.5",
  defaultLanguage: "en",
  defaultReminderSchedule: "after-7",
};

describe("readFields", () => {
  it("reads every field and turns missing or non-text entries into empty strings", () => {
    const data = new FormData();
    data.set("name", "Acme");
    data.set("taxId", new File(["x"], "x.txt"));
    const values = readFields(data);
    expect(Object.keys(values)).toEqual([...FIELD_NAMES]);
    expect(values.name).toBe("Acme");
    expect(values.taxId).toBe("");
    expect(values.billingEmail).toBe("");
  });
});

describe("validateCustomer", () => {
  it("accepts valid input, trimming values", () => {
    expect(validateCustomer(valid)).toEqual({
      ok: true,
      value: {
        name: "Acme Ltd",
        billingEmail: "billing@acme.test",
        billingAddress: {
          line1: "1 Main St",
          line2: "",
          city: "Singapore",
          region: "",
          postalCode: "018956",
          country: "Singapore",
        },
        taxId: "GST-123",
        defaultCurrency: "SGD",
        defaultPaymentTerms: 14,
        defaultTaxRate: 7.5,
        defaultLanguage: "en",
        defaultReminderSchedule: "after-7",
      },
    });
  });

  it("leaves blank tax rate, language and reminder schedule unset", () => {
    const result = validateCustomer({
      ...valid,
      defaultTaxRate: " ",
      defaultLanguage: "",
      defaultReminderSchedule: "",
    });
    expect(result.ok && result.value).toMatchObject({
      defaultTaxRate: null,
      defaultLanguage: null,
      defaultReminderSchedule: null,
    });
  });

  it("accepts a tax rate from 0 to 100 with at most 2 decimals", () => {
    for (const rate of ["0", "100", "100.00", "12.5", "0.05"]) {
      const result = validateCustomer({ ...valid, defaultTaxRate: rate });
      expect(result.ok && result.value.defaultTaxRate).toBe(Number(rate));
    }
  });

  it("rejects a tax rate that is negative, over 100, too precise or not a number", () => {
    for (const rate of ["-1", "100.01", "101", "1.234", "abc", ".5", "5.", "1e2"]) {
      expect(validateCustomer({ ...valid, defaultTaxRate: rate })).toEqual({
        ok: false,
        errors: { defaultTaxRate: "Enter a percentage from 0 to 100 with at most 2 decimals" },
      });
    }
  });

  it("rejects a language or reminder schedule outside its list", () => {
    expect(
      validateCustomer({ ...valid, defaultLanguage: "xx", defaultReminderSchedule: "weekly" }),
    ).toEqual({
      ok: false,
      errors: {
        defaultLanguage: "Choose a language from the list",
        defaultReminderSchedule: "Choose a reminder schedule from the list",
      },
    });
    for (const schedule of ["none", "on-due", "after-3", "after-7", "after-14"]) {
      const result = validateCustomer({ ...valid, defaultReminderSchedule: schedule });
      expect(result.ok && result.value.defaultReminderSchedule).toBe(schedule);
    }
  });

  it("requires name, billing email, address line 1 and country", () => {
    const result = validateCustomer({ ...EMPTY_VALUES, name: "   " });
    expect(result).toEqual({
      ok: false,
      errors: {
        name: "Name is required",
        billingEmail: "Billing email is required",
        line1: "Address line 1 is required",
        country: "Country is required",
      },
    });
  });

  it("defaults blank payment terms to 30 days and allows the bounds", () => {
    const blank = validateCustomer({ ...valid, defaultPaymentTerms: " " });
    expect(blank.ok && blank.value.defaultPaymentTerms).toBe(30);
    for (const terms of ["0", "365"]) {
      const result = validateCustomer({ ...valid, defaultPaymentTerms: terms });
      expect(result.ok && result.value.defaultPaymentTerms).toBe(Number(terms));
    }
  });

  it.each(["366", "-1", "1.5", "abc", "1e2"])("rejects payment terms %s", (terms) => {
    expect(validateCustomer({ ...valid, defaultPaymentTerms: terms })).toEqual({
      ok: false,
      errors: { defaultPaymentTerms: "Enter a whole number of days from 0 to 365" },
    });
  });

  it.each([
    "not-an-email",
    "@acme.test",
    "a@@acme.test",
    "a@b@acme.test",
    "a@acme",
    "a@.test",
    "a@acme.",
    "a@ac..me",
    "a b@acme.test",
  ])("rejects malformed billing email %s", (billingEmail) => {
    expect(validateCustomer({ ...valid, billingEmail })).toEqual({
      ok: false,
      errors: { billingEmail: "Enter a valid email address" },
    });
  });

  it("rejects a currency outside the list and accepts every listed one", () => {
    expect(validateCustomer({ ...valid, defaultCurrency: "XXX" })).toEqual({
      ok: false,
      errors: { defaultCurrency: "Choose a currency from the list" },
    });
    for (const code of CURRENCIES) {
      expect(validateCustomer({ ...valid, defaultCurrency: code }).ok).toBe(true);
    }
  });

  it("rejects values over their length limit and accepts them at the limit", () => {
    const long = validateCustomer({ ...valid, name: "n".repeat(201), taxId: "t".repeat(51) });
    expect(long).toEqual({
      ok: false,
      errors: {
        name: "Name must be at most 200 characters",
        taxId: "Tax ID must be at most 50 characters",
      },
    });
    const email = `${"a".repeat(245)}@acme.test`;
    expect(validateCustomer({ ...valid, billingEmail: email }).ok).toBe(false);
    expect(validateCustomer({ ...valid, name: "n".repeat(200), taxId: "t".repeat(50) }).ok).toBe(
      true,
    );
  });
});

describe("readConfirmed", () => {
  it("is true only for the Save anyway button's value", () => {
    const data = new FormData();
    expect(readConfirmed(data)).toBe(false);
    data.set("confirmDuplicate", "yes");
    expect(readConfirmed(data)).toBe(false);
    data.set("confirmDuplicate", "1");
    expect(readConfirmed(data)).toBe(true);
  });
});
