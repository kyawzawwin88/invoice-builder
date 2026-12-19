export const CURRENCIES = [
  "AUD", "CAD", "CHF", "CNY", "DKK", "EUR", "GBP", "HKD", "IDR", "INR", "JPY", "MMK",
  "MYR", "NOK", "NZD", "PHP", "SEK", "SGD", "THB", "USD",
] as const;

export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_PAYMENT_TERMS = 30;
export const MAX_PAYMENT_TERMS = 365;

export const FIELD_NAMES = [
  "name",
  "billingEmail",
  "line1",
  "line2",
  "city",
  "region",
  "postalCode",
  "country",
  "taxId",
  "defaultCurrency",
  "defaultPaymentTerms",
] as const;

export type FieldName = (typeof FIELD_NAMES)[number];
export type FieldValues = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

export interface CustomerDetails {
  name: string;
  billingEmail: string;
  billingAddress: {
    line1: string;
    line2: string;
    city: string;
    region: string;
    postalCode: string;
    country: string;
  };
  taxId: string;
  defaultCurrency: string;
  defaultPaymentTerms: number;
}

export const LABELS: Record<FieldName, string> = {
  name: "Name",
  billingEmail: "Billing email",
  line1: "Address line 1",
  line2: "Address line 2",
  city: "City",
  region: "State or region",
  postalCode: "Postal code",
  country: "Country",
  taxId: "Tax ID",
  defaultCurrency: "Default currency",
  defaultPaymentTerms: "Default payment terms (days net)",
};

export const EMPTY_VALUES: FieldValues = {
  name: "",
  billingEmail: "",
  line1: "",
  line2: "",
  city: "",
  region: "",
  postalCode: "",
  country: "",
  taxId: "",
  defaultCurrency: DEFAULT_CURRENCY,
  defaultPaymentTerms: String(DEFAULT_PAYMENT_TERMS),
};

const REQUIRED: readonly FieldName[] = ["name", "billingEmail", "line1", "country"];

const MAX_LENGTH: Partial<Record<FieldName, number>> = {
  name: 200,
  billingEmail: 254,
  line1: 200,
  line2: 200,
  city: 200,
  region: 200,
  postalCode: 200,
  country: 200,
  taxId: 50,
};

/** Linear scan, no regular expression: one "@", a local part, and a dotted domain without empty labels. */
export function isEmail(value: string): boolean {
  const at = value.indexOf("@");
  if (at < 1 || at !== value.lastIndexOf("@") || /\s/.test(value)) {
    return false;
  }
  const labels = value.slice(at + 1).split(".");
  return labels.length >= 2 && labels.every((label) => label.length > 0);
}

export function readFields(formData: FormData): FieldValues {
  const values = { ...EMPTY_VALUES };
  for (const name of FIELD_NAMES) {
    const value = formData.get(name);
    values[name] = typeof value === "string" ? value : "";
  }
  return values;
}

/** True when the user pressed "Save anyway" after a duplicate warning. */
export function readConfirmed(formData: FormData): boolean {
  return formData.get("confirmDuplicate") === "1";
}

export type Validation =
  | { ok: true; value: CustomerDetails }
  | { ok: false; errors: FieldErrors };

/** Trims every value and applies the customer rules; the single place those rules live. */
export function validateCustomer(raw: FieldValues): Validation {
  const v = {} as FieldValues;
  for (const name of FIELD_NAMES) {
    v[name] = raw[name].trim();
  }
  const errors: FieldErrors = {};

  for (const name of REQUIRED) {
    if (!v[name]) {
      errors[name] = `${LABELS[name]} is required`;
    }
  }
  for (const [name, max] of Object.entries(MAX_LENGTH) as [FieldName, number][]) {
    if (!errors[name] && v[name].length > max) {
      errors[name] = `${LABELS[name]} must be at most ${max} characters`;
    }
  }
  if (!errors.billingEmail && !isEmail(v.billingEmail)) {
    errors.billingEmail = "Enter a valid email address";
  }
  if (!(CURRENCIES as readonly string[]).includes(v.defaultCurrency)) {
    errors.defaultCurrency = "Choose a currency from the list";
  }
  const terms = v.defaultPaymentTerms === "" ? DEFAULT_PAYMENT_TERMS : Number(v.defaultPaymentTerms);
  if (
    !/^\d*$/.test(v.defaultPaymentTerms) ||
    !Number.isInteger(terms) ||
    terms > MAX_PAYMENT_TERMS
  ) {
    errors.defaultPaymentTerms = `Enter a whole number of days from 0 to ${MAX_PAYMENT_TERMS}`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      name: v.name,
      billingEmail: v.billingEmail,
      billingAddress: {
        line1: v.line1,
        line2: v.line2,
        city: v.city,
        region: v.region,
        postalCode: v.postalCode,
        country: v.country,
      },
      taxId: v.taxId,
      defaultCurrency: v.defaultCurrency,
      defaultPaymentTerms: terms,
    },
  };
}
