import { formatDate, translator, type Language } from "@invoice-builder/nextjs-app-shell/i18n";
import { RECURRING_ERRORS, SCHEDULE_MESSAGES } from "./messages";
import {
  EMPTY_VALUES,
  currencyDigits,
  lineItemsOf,
  withBlankRow,
  type FieldErrors,
  type FieldValues,
  type LineItem,
  type LineItemErrors,
} from "@invoice-builder/nextjs-invoice/views";
import type { Schedule, ScheduleErrors, ScheduleInput, TemplateDefaults } from "./schedule";

export interface ScheduleFormValues {
  name: string;
  amount: string;
  currency: string;
  intervalMonths: string;
  nextDue: string;
}

/** A template's errors by field; `lineItems` is about the rows as a whole. */
export type TemplateErrors = FieldErrors & ScheduleErrors & { lineItems?: string };

/** `error` is about the whole save; `errors` and `lineItemErrors` belong to a template's fields. */
export type ScheduleFormState =
  | {
      saved?: true;
      error?: string;
      errors?: TemplateErrors;
      lineItemErrors?: LineItemErrors;
      values: ScheduleFormValues;
    }
  | undefined;

/** The invoice defaults of a template as form text. */
export interface TemplateText {
  fields: FieldValues;
  lineItems: LineItem[];
}

export const EMPTY_TEMPLATE: TemplateText = { fields: EMPTY_VALUES, lineItems: withBlankRow([]) };

/** One saved schedule as the page lists it, with the values its form starts from. */
export interface ScheduleItem {
  id: string;
  title: string;
  summary: string;
  paused: boolean;
  values: ScheduleFormValues;
  /** Present on a series template; a schedule without it keeps the amount form. */
  template?: TemplateText;
}

export const EMPTY_SCHEDULE: ScheduleFormValues = {
  name: "",
  amount: "",
  currency: "USD",
  intervalMonths: "1",
  nextDue: "",
};

export function templateText(customerId: string, currency: string, defaults: TemplateDefaults): TemplateText {
  const { paymentTerms, taxRate, language, reminderSchedule, sellerName, sellerBillingAddress, billingAddress } = defaults;
  return {
    fields: {
      customerId,
      currency,
      sellerName,
      sellerBillingAddress,
      billingAddress,
      paymentTerms: String(paymentTerms),
      taxRate: taxRate === null ? "" : String(taxRate),
      language: language ?? "",
      reminderSchedule: reminderSchedule ?? "",
    },
    lineItems: lineItemsOf(defaults),
  };
}

const utcDay = (date: Date) => date.toISOString().slice(0, 10);

/** The trigger's time of day is configured outside the app, so only the UTC date is known. */
function nextRun(nextDueAt: Date, paused: boolean, now: Date, language: Language): string {
  const t = translator(SCHEDULE_MESSAGES, { language });
  if (paused) {
    return t("paused");
  }
  if (utcDay(nextDueAt) <= utcDay(now)) {
    return t("dueNow");
  }
  return t("nextRun", { date: formatDate(nextDueAt, language) });
}

/** The amount keeps its currency code, because one customer can have schedules in several currencies. */
export function toScheduleItem(schedule: Schedule, now: Date, language: Language = "en"): ScheduleItem {
  const { id, name, customerId, amountMinor, currency, intervalMonths, nextDueAt, pausedAt, defaults } = schedule;
  // A schedule without defaults keeps the two decimals it was typed with.
  const digits = defaults ? currencyDigits(currency) : 2;
  const amount = (amountMinor / 10 ** digits).toFixed(digits);
  const paused = Boolean(pausedAt);
  const t = translator(SCHEDULE_MESSAGES, { language });
  const frequency = intervalMonths === 1 ? t("monthly") : t("everyMonths", { months: intervalMonths });
  return {
    id,
    title: name || t("title"),
    summary: [`${currency} ${amount}`, frequency, nextRun(nextDueAt, paused, now, language)].join(" · "),
    paused,
    values: {
      name: name ?? "",
      amount,
      currency,
      intervalMonths: String(intervalMonths),
      nextDue: utcDay(nextDueAt),
    },
    ...(defaults ? { template: templateText(customerId, currency, defaults) } : {}),
  };
}

const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What the form posts, as text; a missing or non-text field reads as empty. */
export function readScheduleForm(formData: FormData): ScheduleFormValues {
  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: read("name"),
    amount: read("amount"),
    currency: read("currency").toUpperCase(),
    intervalMonths: read("intervalMonths"),
    nextDue: read("nextDue"),
  };
}

/** Turns the form into a schedule; the amount is in major units with up to two decimals. */
export function toScheduleInput(
  customerId: string,
  values: ScheduleFormValues,
): { ok: true; input: ScheduleInput } | { ok: false; error: string } {
  if (!AMOUNT.test(values.amount)) {
    return { ok: false, error: RECURRING_ERRORS.en.typedAmount };
  }
  if (!DATE.test(values.nextDue)) {
    return { ok: false, error: RECURRING_ERRORS.en.chooseDue };
  }
  const [whole, cents = ""] = values.amount.split(".");
  return {
    ok: true,
    input: {
      customerId,
      name: values.name,
      amountMinor: Number(whole) * 100 + Number(cents.padEnd(2, "0")),
      currency: values.currency,
      intervalMonths: Number(values.intervalMonths),
      nextDueAt: new Date(`${values.nextDue}T00:00:00Z`),
    },
  };
}
