import type { Schedule, ScheduleInput } from "./schedule";

export interface ScheduleFormValues {
  name: string;
  amount: string;
  currency: string;
  intervalMonths: string;
  nextDue: string;
  /** `active` or `paused`. */
  status: string;
}

export type ScheduleFormState =
  | { saved?: true; error?: string; values: ScheduleFormValues }
  | undefined;

/** One saved schedule as the page lists it, with the values its form starts from. */
export interface ScheduleItem {
  id: string;
  title: string;
  summary: string;
  paused: boolean;
  values: ScheduleFormValues;
}

export const EMPTY_SCHEDULE: ScheduleFormValues = {
  name: "",
  amount: "",
  currency: "USD",
  intervalMonths: "1",
  nextDue: "",
  status: "active",
};

/** The amount keeps its currency code, because one customer can have schedules in several currencies. */
export function toScheduleItem({ id, name, amountMinor, currency, intervalMonths, nextDueAt, pausedAt }: Schedule): ScheduleItem {
  const amount = (amountMinor / 100).toFixed(2);
  const paused = Boolean(pausedAt);
  const frequency = intervalMonths === 1 ? "Every month" : `Every ${intervalMonths} months`;
  const next = `Next ${nextDueAt.toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" })}`;
  return {
    id,
    title: name || "Recurring invoice",
    summary: [`${currency} ${amount}`, frequency, ...(paused ? [] : [next])].join(" · "),
    paused,
    values: {
      name: name ?? "",
      amount,
      currency,
      intervalMonths: String(intervalMonths),
      nextDue: nextDueAt.toISOString().slice(0, 10),
      status: paused ? "paused" : "active",
    },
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
    status: read("status"),
  };
}

/** Turns the form into a schedule; the amount is in major units with up to two decimals. */
export function toScheduleInput(
  customerId: string,
  values: ScheduleFormValues,
): { ok: true; input: ScheduleInput } | { ok: false; error: string } {
  if (!AMOUNT.test(values.amount)) {
    return { ok: false, error: "Enter the amount as a number with up to two decimals, such as 42.00" };
  }
  if (!DATE.test(values.nextDue)) {
    return { ok: false, error: "Choose the due date" };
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
