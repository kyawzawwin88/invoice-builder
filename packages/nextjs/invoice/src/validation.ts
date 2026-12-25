import { isBlankLine, type LineItem, type LineItemField, type StoredLineItem } from "./line-items";
import type { SettlementField } from "./settlement";
import type { ErrorMessage } from "./error-text";

export const CURRENCIES = [
  "AUD", "CAD", "CHF", "CNY", "DKK", "EUR", "GBP", "HKD", "IDR", "INR", "JPY", "MMK",
  "MYR", "NOK", "NZD", "PHP", "SEK", "SGD", "THB", "USD",
] as const;

export const DEFAULT_CURRENCY = "USD";
export const DEFAULT_PAYMENT_TERMS = 30;
export const MAX_PAYMENT_TERMS = 365;
export const MAX_ADDRESS_LENGTH = 1000;
export const MAX_SELLER_NAME_LENGTH = 200;
export const MAX_TAX_RATE = 100;

/** Languages an invoice can be set to; stored as a code only, nothing is translated. */
export const LANGUAGES = ["en"] as const;

/** Reminder presets an invoice can carry; stored as a code only, nothing is sent. */
export const REMINDER_SCHEDULES = ["none", "on-due", "after-3", "after-7", "after-14"] as const;

export const FIELD_NAMES = [
  "sellerName",
  "sellerBillingAddress",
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
/** Field errors in the reader's words, as the editor shows them. */
export type FieldErrors = Partial<Record<FieldName | SettlementField, string>>;
/** Field errors as validation returns them. */
export type FieldProblems = Partial<Record<FieldName | SettlementField, ErrorMessage>>;

/** Errors of one line-item row, by field. */
export type LineItemRowErrors = Partial<Record<LineItemField, string>>;
/** Row errors by the row's index in the submitted list; rows without errors are absent. */
export type LineItemErrors = Record<number, LineItemRowErrors>;
export type LineItemRowProblems = Partial<Record<LineItemField, ErrorMessage>>;
export type LineItemProblems = Record<number, LineItemRowProblems>;

/** What still stops a stored draft from being issued; `lineItems` is the error for having none. */
export interface IssuanceIssues {
  errors: FieldProblems & { lineItems?: ErrorMessage };
  /** Keyed by the row's index in the stored draft. */
  lineItemErrors: LineItemProblems;
}

/** `IssuanceIssues` in the reader's words. */
export interface ShownIssues {
  errors: FieldErrors & { lineItems?: string };
  lineItemErrors: LineItemErrors;
}

/** `values` and `lineItems` echo the submitted fields so the editor keeps them; `saved` marks a successful save. */
export type InvoiceFormState =
  | {
      errors?: FieldErrors;
      lineItemErrors?: LineItemErrors;
      values: FieldValues;
      lineItems?: LineItem[];
      invalidRecordIds?: string[];
      saved?: boolean;
      /** The save was refused because the invoice is no longer a draft; holds its page's path. */
      lockedHref?: string;
      /** The stored draft's outstanding issuance errors, as of this save attempt. */
      issues?: ShownIssues;
    }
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

/** `current` (a blank invoice by default) with the customer and that customer's defaults copied onto it. */
export function valuesForCustomer(customer: CustomerOption, current: FieldValues = EMPTY_VALUES): FieldValues {
  return {
    ...current,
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
  sellerName: string;
  sellerBillingAddress: string;
  customerId: string;
  currency: string;
  paymentTerms: number;
  billingAddress: string;
  /** Percentage from 0 to 100; null when no tax rate is set. */
  taxRate: number | null;
  language: string | null;
  reminderSchedule: string | null;
}

export const EMPTY_VALUES: FieldValues = {
  sellerName: "",
  sellerBillingAddress: "",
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
  | { ok: false; errors: FieldProblems };

/** The seller may be left empty on a draft; issuance requires it. */
function sellerErrors({ sellerName, sellerBillingAddress }: FieldValues): FieldProblems {
  const errors: FieldProblems = {};
  if (sellerName.length > MAX_SELLER_NAME_LENGTH) {
    errors.sellerName = { key: "sellerNameLong", values: { max: MAX_SELLER_NAME_LENGTH } };
  }
  if (sellerBillingAddress.length > MAX_ADDRESS_LENGTH) {
    errors.sellerBillingAddress = { key: "sellerAddressLong", values: { max: MAX_ADDRESS_LENGTH } };
  }
  return errors;
}

/** Trims every value and applies the draft-invoice rules; the single place those rules live. */
export function validateInvoice(raw: FieldValues): Validation {
  const v = {} as FieldValues;
  for (const name of FIELD_NAMES) {
    v[name] = raw[name].trim();
  }
  const errors = sellerErrors(v);

  if (!v.customerId) {
    errors.customerId = "chooseCustomer";
  }
  if (!(CURRENCIES as readonly string[]).includes(v.currency)) {
    errors.currency = "chooseCurrency";
  }
  if (!/^\d+$/.test(v.paymentTerms) || Number(v.paymentTerms) > MAX_PAYMENT_TERMS) {
    errors.paymentTerms = { key: "paymentDays", values: { max: MAX_PAYMENT_TERMS } };
  }
  if (!v.billingAddress) {
    errors.billingAddress = "addressRequired";
  } else if (v.billingAddress.length > MAX_ADDRESS_LENGTH) {
    errors.billingAddress = { key: "addressLong", values: { max: MAX_ADDRESS_LENGTH } };
  }
  if (
    v.taxRate !== "" &&
    !(/^\d+(\.\d{1,2})?$/.test(v.taxRate) && Number(v.taxRate) <= MAX_TAX_RATE)
  ) {
    errors.taxRate = { key: "taxRate", values: { max: MAX_TAX_RATE } };
  }
  if (v.language !== "" && !(LANGUAGES as readonly string[]).includes(v.language)) {
    errors.language = "chooseLanguage";
  }
  if (
    v.reminderSchedule !== "" &&
    !(REMINDER_SCHEDULES as readonly string[]).includes(v.reminderSchedule)
  ) {
    errors.reminderSchedule = "chooseReminder";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      sellerName: v.sellerName,
      sellerBillingAddress: v.sellerBillingAddress,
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

export const MAX_DESCRIPTION_LENGTH = 500;
const AMOUNT = /^\d+(\.\d{1,2})?$/;

function validateRow({ description, quantity, unitPrice }: LineItem): LineItemRowProblems {
  const errors: LineItemRowProblems = {};
  const text = description.trim();
  if (!text) {
    errors.description = "descriptionRequired";
  } else if (text.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = { key: "descriptionLong", values: { max: MAX_DESCRIPTION_LENGTH } };
  }
  const qty = quantity.trim();
  if (!AMOUNT.test(qty) || Number(qty) <= 0) {
    errors.quantity = "quantity";
  }
  if (!AMOUNT.test(unitPrice.trim())) {
    errors.unitPrice = "unitPrice";
  }
  return errors;
}

export type LineItemsValidation =
  | { ok: true; value: StoredLineItem[] }
  | { ok: false; errors: LineItemProblems };

/** Drops rows whose three fields are blank, then checks every other row; errors are keyed by submitted row index. */
export function validateLineItems(rows: readonly LineItem[]): LineItemsValidation {
  const errors: LineItemProblems = {};
  const value: StoredLineItem[] = [];
  rows.forEach((row, index) => {
    if (isBlankLine(row)) {
      return;
    }
    const rowErrors = validateRow(row);
    if (Object.keys(rowErrors).length > 0) {
      errors[index] = rowErrors;
    } else {
      value.push({
        description: row.description.trim(),
        quantity: Number(row.quantity.trim()),
        unitPrice: Number(row.unitPrice.trim()),
        ...(row.sourceId && { sourceId: row.sourceId }),
      });
    }
  });
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value };
}

/** An invoice's details together with its validated line items. */
export type DraftDetails = InvoiceDetails & { lineItems: StoredLineItem[] };

export type DraftValidation =
  | { ok: true; value: DraftDetails }
  | { ok: false; errors: FieldProblems; lineItemErrors: LineItemProblems };

/** Validates the fields and the rows together, so one failing part blocks the whole save and every error shows at once. */
export function validateDraft(raw: FieldValues, rows: readonly LineItem[]): DraftValidation {
  const details = validateInvoice(raw);
  const items = validateLineItems(rows);
  if (details.ok && items.ok) {
    return { ok: true, value: { ...details.value, lineItems: items.value } };
  }
  return {
    ok: false,
    errors: details.ok ? {} : details.errors,
    lineItemErrors: items.ok ? {} : items.errors,
  };
}
