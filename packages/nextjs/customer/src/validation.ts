import { LANGUAGE_NAMES, REMINDER_NAMES } from "./messages/choices";
import { FIELD_ERRORS } from "./messages/field-errors";
import { FIELD_LABELS } from "./messages/fields";
import type { Problem } from "./problem";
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
export const LANGUAGE_LABELS: Record<(typeof LANGUAGES)[number], string> = LANGUAGE_NAMES.en;

/** Reminder presets an invoice can carry; stored as a code only, nothing is sent. */
export const REMINDER_SCHEDULES = ["none", "on-due", "after-3", "after-7", "after-14"] as const;
export const REMINDER_LABELS: Record<(typeof REMINDER_SCHEDULES)[number], string> = REMINDER_NAMES.en;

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
export type FieldProblem = Problem<(typeof FIELD_ERRORS)["en"]>;
export type FieldErrors = Partial<Record<FieldName, FieldProblem>>;
/** The errors and warnings as the form shows them, in the reader's language. */
export type FieldMessages = Partial<Record<FieldName, string>>;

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

export const LABELS: Record<FieldName, string> = FIELD_LABELS.en;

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

/** The fields a customer cannot be saved without; the form marks exactly these. */
export const REQUIRED_FIELDS: readonly FieldName[] = ["name", "billingEmail", "line1", "country"];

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
  for (const name of REQUIRED_FIELDS) {
    if (!v[name]) {
      errors[name] = { key: `${name}Required` as "nameRequired" };
    }
  }
  for (const [name, max] of Object.entries(MAX_LENGTH) as [FieldName, number][]) {
    if (!errors[name] && v[name].length > max) {
      errors[name] = { key: `${name}TooLong` as "nameTooLong", values: { max } };
    }
  }
  if (!errors.billingEmail && !isEmail(v.billingEmail)) {
    errors.billingEmail = { key: "invalidEmail" };
  }
  return errors;
}

/** Rules for the payment terms, as a number of days when they pass. */
function termsError(v: FieldValues, terms: number): FieldProblem | undefined {
  if (!/^\d*$/.test(v.defaultPaymentTerms) || !Number.isInteger(terms) || terms > MAX_PAYMENT_TERMS) {
    return { key: "invalidPaymentTerms", values: { max: MAX_PAYMENT_TERMS } };
  }
  return undefined;
}

/** Rules for the currency, terms, tax rate, language and reminder defaults. */
function defaultErrors(v: FieldValues, terms: number): FieldErrors {
  const errors: FieldErrors = {};
  if (!isChoice(CURRENCIES, v.defaultCurrency)) {
    errors.defaultCurrency = { key: "invalidCurrency" };
  }
  const termsProblem = termsError(v, terms);
  if (termsProblem) {
    errors.defaultPaymentTerms = termsProblem;
  }
  if (
    v.defaultTaxRate !== "" &&
    !(/^\d+(\.\d{1,2})?$/.test(v.defaultTaxRate) && Number(v.defaultTaxRate) <= MAX_TAX_RATE)
  ) {
    errors.defaultTaxRate = { key: "invalidTaxRate", values: { max: MAX_TAX_RATE } };
  }
  if (v.defaultLanguage !== "" && !isChoice(LANGUAGES, v.defaultLanguage)) {
    errors.defaultLanguage = { key: "invalidLanguage" };
  }
  if (v.defaultReminderSchedule !== "" && !isChoice(REMINDER_SCHEDULES, v.defaultReminderSchedule)) {
    errors.defaultReminderSchedule = { key: "invalidReminder" };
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
