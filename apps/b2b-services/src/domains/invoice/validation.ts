export const CURRENCIES = [
  "AUD", "CAD", "CHF", "CNY", "DKK", "EUR", "GBP", "HKD", "IDR", "INR", "JPY", "MMK",
  "MYR", "NOK", "NZD", "PHP", "SEK", "SGD", "THB", "USD",
] as const;

export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_PAYMENT_TERMS = 30;
export const MAX_PAYMENT_TERMS = 365;
export const MAX_ADDRESS_LENGTH = 1000;

export const FIELD_NAMES = ["customerId", "currency", "paymentTerms", "billingAddress"] as const;

export type FieldName = (typeof FIELD_NAMES)[number];
export type FieldValues = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

/** `values` echoes the submitted fields so the editor keeps them; `saved` marks a successful save. */
export type InvoiceFormState =
  | { errors?: FieldErrors; values: FieldValues; saved?: boolean }
  | undefined;

/** A customer the invoice can copy from; the route layer supplies these. */
export interface CustomerOption {
  id: string;
  name: string;
  currency: string;
  paymentTerms: string;
  billingAddress: string;
  /** True only for an archived customer an existing invoice still points at. */
  archived?: boolean;
}

export interface InvoiceDetails {
  customerId: string;
  currency: string;
  paymentTerms: number;
  billingAddress: string;
}

export const LABELS: Record<FieldName, string> = {
  customerId: "Customer",
  currency: "Currency",
  paymentTerms: "Payment terms (days net)",
  billingAddress: "Billing address",
};

export const EMPTY_VALUES: FieldValues = {
  customerId: "",
  currency: DEFAULT_CURRENCY,
  paymentTerms: String(DEFAULT_PAYMENT_TERMS),
  billingAddress: "",
};

export function readFields(formData: FormData): FieldValues {
  const values = { ...EMPTY_VALUES };
  for (const name of FIELD_NAMES) {
    const value = formData.get(name);
    values[name] = typeof value === "string" ? value : "";
  }
  return values;
}

export type Validation =
  | { ok: true; value: InvoiceDetails }
  | { ok: false; errors: FieldErrors };

/** Trims every value and applies the draft-invoice rules; the single place those rules live. */
export function validateInvoice(raw: FieldValues): Validation {
  const v = {} as FieldValues;
  for (const name of FIELD_NAMES) {
    v[name] = raw[name].trim();
  }
  const errors: FieldErrors = {};

  if (!v.customerId) {
    errors.customerId = "Choose a customer";
  }
  if (!(CURRENCIES as readonly string[]).includes(v.currency)) {
    errors.currency = "Choose a currency from the list";
  }
  if (!/^\d+$/.test(v.paymentTerms) || Number(v.paymentTerms) > MAX_PAYMENT_TERMS) {
    errors.paymentTerms = `Enter a whole number of days from 0 to ${MAX_PAYMENT_TERMS}`;
  }
  if (!v.billingAddress) {
    errors.billingAddress = "Billing address is required";
  } else if (v.billingAddress.length > MAX_ADDRESS_LENGTH) {
    errors.billingAddress = `Billing address must be at most ${MAX_ADDRESS_LENGTH} characters`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      customerId: v.customerId,
      currency: v.currency,
      paymentTerms: Number(v.paymentTerms),
      billingAddress: v.billingAddress,
    },
  };
}
