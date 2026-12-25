import type { Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { RECURRING_ERRORS } from "./messages";
import {
  computeTotals,
  errorTexts,
  lineErrorTexts,
  readFields,
  readLineItems,
  validateInvoice,
  validateLineItems,
  type FieldValues,
  type LineItem,
  type LineItemErrors,
} from "@invoice-builder/nextjs-invoice/views";
import { scheduleErrors, type ScheduleInput } from "./schedule";
import type { ScheduleFormValues, TemplateErrors } from "./schedule-form";

export type TemplateInput =
  | { ok: true; input: ScheduleInput }
  | { ok: false; errors: TemplateErrors; lineItemErrors: LineItemErrors };

type StoredRows = Extract<ReturnType<typeof validateLineItems>, { ok: true }>["value"];

/** A calendar date as midnight UTC; an invalid date for text such as `2026-02-31`, which would roll over. */
function dueDate(text: string): Date {
  const date = new Date(`${text}T00:00:00Z`);
  const real = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
  return real ? date : new Date(NaN);
}

/** The invoice total in minor units, or NaN when the rows are too large to total. */
function totalOf(items: StoredRows, currency: string, taxRate: number | null): number {
  const countable = items.every(
    ({ quantity, unitPrice }) => Number.isFinite(quantity * 100) && Number.isFinite(unitPrice * 100),
  );
  return countable ? computeTotals(items, currency, taxRate).total : NaN;
}

function amountError(items: StoredRows, total: number): string | undefined {
  if (items.length === 0) {
    return RECURRING_ERRORS.en.noLines;
  }
  if (total === 0) {
    return RECURRING_ERRORS.en.zeroTotal;
  }
  return Number.isSafeInteger(total) ? undefined : RECURRING_ERRORS.en.largeTotal;
}

/** Checks the defaults with the invoice rules, then computes the amount; a posted amount is never read. */
function checkDefaults(fields: FieldValues, rows: readonly LineItem[], locale: Required<Locale>) {
  const details = validateInvoice(fields);
  const items = validateLineItems(rows);
  const taxRate = details.ok ? details.value.taxRate : null;
  const total = items.ok ? totalOf(items.value, fields.currency.trim(), taxRate) : NaN;
  const lineItems = items.ok ? amountError(items.value, total) : undefined;
  return {
    details,
    items,
    total,
    errors: { ...(details.ok ? {} : errorTexts(details.errors, locale)), ...(lineItems ? { lineItems } : {}) },
    lineItemErrors: items.ok ? {} : lineErrorTexts(items.errors, locale),
  };
}

/** Turns the template form into a schedule with its defaults, or every error at once. */
export function toTemplateInput(
  customerId: string,
  values: ScheduleFormValues,
  formData: FormData,
  locale: Required<Locale>,
): TemplateInput {
  const fields = { ...readFields(formData), customerId };
  const { details, items, total, errors: defaultErrors, lineItemErrors } = checkDefaults(fields, readLineItems(formData), locale);
  const schedule = {
    customerId,
    name: values.name,
    intervalMonths: Number(values.intervalMonths),
    nextDueAt: dueDate(values.nextDue),
  };
  // The amount and currency have their own checks above, so stand-ins keep them out of these.
  const errors: TemplateErrors = {
    ...scheduleErrors({ ...schedule, amountMinor: 1, currency: "USD" }),
    ...defaultErrors,
  };
  if (errors.nextDue) {
    errors.nextDue = RECURRING_ERRORS.en.realDue;
  }
  if (!details.ok || !items.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors, lineItemErrors };
  }
  const { sellerName, sellerBillingAddress, paymentTerms, billingAddress, taxRate, language, reminderSchedule, currency } =
    details.value;
  const rest = { sellerName, sellerBillingAddress, paymentTerms, billingAddress, taxRate, language, reminderSchedule };
  return {
    ok: true,
    input: { ...schedule, amountMinor: total, currency, defaults: { ...rest, lineItems: items.value } },
  };
}
