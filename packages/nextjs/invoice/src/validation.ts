import type { LineItem } from "./line-items";

export const CURRENCIES = [
  "AUD", "CAD", "CHF", "CNY", "DKK", "EUR", "GBP", "HKD", "IDR", "INR", "JPY", "MMK",
  "MYR", "NOK", "NZD", "PHP", "SEK", "SGD", "THB", "USD",
] as const;

export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_PAYMENT_TERMS = 30;
export const MAX_PAYMENT_TERMS = 365;
export const MAX_ADDRESS_LENGTH = 1000;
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
  "customerId",
  "currency",
  "paymentTerms",
  "billingAddress",
  "taxRate",
  "language",
  "reminderSchedule",
] as const;

export type FieldName = (typeof FIELD_NAMES)[number];
export type FieldValues = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

/** `values` and `lineItems` echo the submitted fields so the editor keeps them; `saved` marks a successful save. */
export type InvoiceFormState =
  | { errors?: FieldErrors; values: FieldValues; lineItems?: LineItem[]; saved?: boolean }
  | undefined;

/** A customer the invoice can copy from; the route layer supplies these. */
export interface CustomerOption {
  id: string;
  name: string;
  currency: string;
  paymentTerms: string;
  /** The customer's other defaults as form text; "" when the customer has none. */
  taxRate: string;
  language: string;
  reminderSchedule: string;
  billingAddress: string;
  /** True only for an archived customer an existing invoice still points at. */
  archived?: boolean;
}

/** A new invoice for the customer, filled with that customer's defaults. */
export function valuesForCustomer(customer: CustomerOption): FieldValues {
  return {
    customerId: customer.id,
    currency: customer.currency,
    paymentTerms: customer.paymentTerms,
    billingAddress: customer.billingAddress,
    taxRate: customer.taxRate,
    language: customer.language,
    reminderSchedule: customer.reminderSchedule,
  };
}

export interface InvoiceDetails {
  customerId: string;
  currency: string;
  paymentTerms: number;
  billingAddress: string;
  /** Percentage from 0 to 100; null when no tax rate is set. */
  taxRate: number | null;
  language: string | null;
  reminderSchedule: string | null;
}

export const LABELS: Record<FieldName, string> = {
  customerId: "Customer",
  currency: "Currency",
  paymentTerms: "Payment terms (days net)",
  billingAddress: "Billing address",
  taxRate: "Tax rate (%)",
  language: "Language",
  reminderSchedule: "Reminder schedule",
};

export const EMPTY_VALUES: FieldValues = {
  customerId: "",
  currency: DEFAULT_CURRENCY,
  paymentTerms: String(DEFAULT_PAYMENT_TERMS),
  billingAddress: "",
  taxRate: "",
  language: "",
  reminderSchedule: "",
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
  if (
    v.taxRate !== "" &&
    !(/^\d+(\.\d{1,2})?$/.test(v.taxRate) && Number(v.taxRate) <= MAX_TAX_RATE)
  ) {
    errors.taxRate = `Enter a percentage from 0 to ${MAX_TAX_RATE} with at most 2 decimals`;
  }
  if (v.language !== "" && !(LANGUAGES as readonly string[]).includes(v.language)) {
    errors.language = "Choose a language from the list";
  }
  if (
    v.reminderSchedule !== "" &&
    !(REMINDER_SCHEDULES as readonly string[]).includes(v.reminderSchedule)
  ) {
    errors.reminderSchedule = "Choose a reminder schedule from the list";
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
      taxRate: v.taxRate === "" ? null : Number(v.taxRate),
      language: v.language || null,
      reminderSchedule: v.reminderSchedule || null,
    },
  };
}
