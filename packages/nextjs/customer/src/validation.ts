import type { TaxIdCheck } from "./tax-id-status";
export const CURRENCIES = [
  "AUD", "CAD", "CHF", "CNY", "DKK", "EUR", "GBP", "HKD", "IDR", "INR", "JPY", "MMK",
  "MYR", "NOK", "NZD", "PHP", "SEK", "SGD", "THB", "USD",
] as const;

export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_PAYMENT_TERMS = 30;
export const MAX_PAYMENT_TERMS = 365;
export const MAX_TAX_RATE = 100;

/** Languages an invoice can be set to; stored as a code only, nothing is translated. */
export const LANGUAGES = ["en"] as const;
export const LANGUAGE_LABELS: Record<(typeof LANGUAGES)[number], string> = { en: "English" };

/** Reminder presets an invoice can carry; stored as a code only, nothing is sent. */
export const REMINDER_SCHEDULES = ["none", "on-due", "after-3", "after-7", "after-14"] as const;
export const REMINDER_LABELS: Record<(typeof REMINDER_SCHEDULES)[number], string> = {
  none: "No reminders",
  "on-due": "On the due date",
  "after-3": "3 days after due",
  "after-7": "7 days after due",
  "after-14": "14 days after due",
};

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
  "defaultTaxRate",
  "defaultLanguage",
  "defaultReminderSchedule",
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
  /** Outcome of the last tax ID check. Missing (customers saved earlier) means not checked. */
  taxIdCheck?: TaxIdCheck | null;
  defaultCurrency: string;
  defaultPaymentTerms: number;
  /** Percentage from 0 to 100. Null or missing (customers saved earlier) means no default. */
  defaultTaxRate?: number | null;
  defaultLanguage?: string | null;
  defaultReminderSchedule?: string | null;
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
  defaultTaxRate: "Default tax rate (%)",
  defaultLanguage: "Default language",
  defaultReminderSchedule: "Default reminder schedule",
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
  defaultTaxRate: "",
  defaultLanguage: "",
  defaultReminderSchedule: "",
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

const isChoice = (choices: readonly string[], value: string): boolean => choices.includes(value);

/** Required, length and email rules for the text fields. */
function textErrors(v: FieldValues): FieldErrors {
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
  return errors;
}

/** Rules for the payment terms, as a number of days when they pass. */
function termsError(v: FieldValues, terms: number): string | undefined {
  if (!/^\d*$/.test(v.defaultPaymentTerms) || !Number.isInteger(terms) || terms > MAX_PAYMENT_TERMS) {
    return `Enter a whole number of days from 0 to ${MAX_PAYMENT_TERMS}`;
  }
  return undefined;
}

/** Rules for the currency, terms, tax rate, language and reminder defaults. */
function defaultErrors(v: FieldValues, terms: number): FieldErrors {
  const errors: FieldErrors = {};
  if (!isChoice(CURRENCIES, v.defaultCurrency)) {
    errors.defaultCurrency = "Choose a currency from the list";
  }
  const termsMessage = termsError(v, terms);
  if (termsMessage) {
    errors.defaultPaymentTerms = termsMessage;
  }
  if (
    v.defaultTaxRate !== "" &&
    !(/^\d+(\.\d{1,2})?$/.test(v.defaultTaxRate) && Number(v.defaultTaxRate) <= MAX_TAX_RATE)
  ) {
    errors.defaultTaxRate = `Enter a percentage from 0 to ${MAX_TAX_RATE} with at most 2 decimals`;
  }
  if (v.defaultLanguage !== "" && !isChoice(LANGUAGES, v.defaultLanguage)) {
    errors.defaultLanguage = "Choose a language from the list";
  }
  if (v.defaultReminderSchedule !== "" && !isChoice(REMINDER_SCHEDULES, v.defaultReminderSchedule)) {
    errors.defaultReminderSchedule = "Choose a reminder schedule from the list";
  }
  return errors;
}

/** Trims every value and applies the customer rules; the single place those rules live. */
export function validateCustomer(raw: FieldValues): Validation {
  const v = {} as FieldValues;
  for (const name of FIELD_NAMES) {
    v[name] = raw[name].trim();
  }
  const terms = v.defaultPaymentTerms === "" ? DEFAULT_PAYMENT_TERMS : Number(v.defaultPaymentTerms);
  const errors: FieldErrors = { ...textErrors(v), ...defaultErrors(v, terms) };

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
      defaultTaxRate: v.defaultTaxRate === "" ? null : Number(v.defaultTaxRate),
      defaultLanguage: v.defaultLanguage || null,
      defaultReminderSchedule: v.defaultReminderSchedule || null,
    },
  };
}
