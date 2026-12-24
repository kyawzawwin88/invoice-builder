import {
  CURRENCIES,
  EMPTY_VALUES,
  FIELD_NAMES,
  MAX_ADDRESS_LENGTH,
  readFields,
  validateDraft,
  validateInvoice,
  validateLineItems,
  type FieldValues,
} from "./validation";

const valid: FieldValues = {
  sellerName: "",
  sellerBillingAddress: "",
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
      sellerName: "",
      sellerBillingAddress: "",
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
        sellerName: "",
        sellerBillingAddress: "",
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
});

describe("validateInvoice preset values", () => {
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
});

describe("validateInvoice rejections", () => {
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

const row = (description: string, quantity: string, unitPrice: string) => ({ description, quantity, unitPrice });

describe("validateLineItems", () => {
  it("trims and converts valid rows to numbers", () => {
    expect(validateLineItems([row(" Design ", " 2.5 ", "10"), row("Fee", "1", "0")])).toEqual({
      ok: true,
      value: [
        { description: "Design", quantity: 2.5, unitPrice: 10 },
        { description: "Fee", quantity: 1, unitPrice: 0 },
      ],
    });
  });

  it("accepts no rows", () => {
    expect(validateLineItems([])).toEqual({ ok: true, value: [] });
  });

  it("drops rows whose three fields are blank", () => {
    expect(validateLineItems([row("", "", ""), row("  ", " ", " "), row("A", "1", "1")])).toEqual({
      ok: true,
      value: [{ description: "A", quantity: 1, unitPrice: 1 }],
    });
  });

  it("requires a description of at most 500 characters", () => {
    const empty = validateLineItems([row("", "1", "1")]);
    expect(empty).toEqual({ ok: false, errors: { 0: { description: "Description is required" } } });
    expect(validateLineItems([row("x".repeat(500), "1", "1")]).ok).toBe(true);
    expect(validateLineItems([row("x".repeat(501), "1", "1")])).toEqual({
      ok: false,
      errors: { 0: { description: "Description must be at most 500 characters" } },
    });
  });

  it.each(["", "0", "0.00", "abc", "-1", "1.234", "1e3", ".5"])("rejects quantity %j", (quantity) => {
    const result = validateLineItems([row("A", quantity, "1")]);
    expect(result).toEqual({
      ok: false,
      errors: { 0: { quantity: "Enter a quantity greater than 0 with at most 2 decimals" } },
    });
  });

});

describe("validateLineItems amounts", () => {
  it.each(["", "abc", "-1", "1.234", "1e3"])("rejects unit price %j", (unitPrice) => {
    const result = validateLineItems([row("A", "1", unitPrice)]);
    expect(result).toEqual({
      ok: false,
      errors: { 0: { unitPrice: "Enter a unit price of 0 or more with at most 2 decimals" } },
    });
  });

  it("accepts a fractional quantity and a free unit price", () => {
    expect(validateLineItems([row("A", "0.01", "0.00")]).ok).toBe(true);
  });

  it("keys errors by submitted row index, blank rows included, and reports every failing field", () => {
    expect(validateLineItems([row("", "", ""), row("A", "1", "1"), row("", "0", "-1")])).toEqual({
      ok: false,
      errors: {
        2: {
          description: "Description is required",
          quantity: "Enter a quantity greater than 0 with at most 2 decimals",
          unitPrice: "Enter a unit price of 0 or more with at most 2 decimals",
        },
      },
    });
  });
});

describe("validateDraft", () => {
  it("combines the details and the rows", () => {
    const result = validateDraft(valid, [row("A", "1", "2")]);
    expect(result).toMatchObject({
      ok: true,
      value: { customerId: "c1", lineItems: [{ description: "A", quantity: 1, unitPrice: 2 }] },
    });
  });

  it("blocks the save on a row error alone", () => {
    expect(validateDraft(valid, [row("", "1", "2")])).toEqual({
      ok: false,
      errors: {},
      lineItemErrors: { 0: { description: "Description is required" } },
    });
  });

  it("blocks the save on a field error alone", () => {
    expect(validateDraft({ ...valid, customerId: "" }, [row("A", "1", "2")])).toEqual({
      ok: false,
      errors: { customerId: "Choose a customer" },
      lineItemErrors: {},
    });
  });

  it("reports field and row errors together", () => {
    const result = validateDraft({ ...valid, customerId: "" }, [row("", "1", "2")]);
    expect(result).toMatchObject({
      ok: false,
      errors: { customerId: "Choose a customer" },
      lineItemErrors: { 0: { description: "Description is required" } },
    });
  });
});

describe("seller details", () => {
  const seller = (sellerName: string, sellerBillingAddress: string) =>
    validateInvoice({ ...EMPTY_VALUES, customerId: "c1", billingAddress: "x", sellerName, sellerBillingAddress });

  it("are optional and trimmed", () => {
    expect(seller("  ", " ")).toMatchObject({ ok: true, value: { sellerName: "", sellerBillingAddress: "" } });
  });

  it("are limited in length", () => {
    expect(seller("a".repeat(200), "a".repeat(1000)).ok).toBe(true);
    expect(seller("a".repeat(201), "a".repeat(1001))).toEqual({
      ok: false,
      errors: {
        sellerName: "Seller name must be at most 200 characters",
        sellerBillingAddress: "Seller billing address must be at most 1000 characters",
      },
    });
  });
});
