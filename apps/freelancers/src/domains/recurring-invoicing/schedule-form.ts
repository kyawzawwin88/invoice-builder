import type { ScheduleInput } from "./schedule";

export interface ScheduleFormValues {
  amount: string;
  currency: string;
  intervalMonths: string;
  firstDue: string;
}

export type ScheduleFormState =
  | { saved?: true; error?: string; values: ScheduleFormValues }
  | undefined;

const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What the form posts, as text; a missing or non-text field reads as empty. */
export function readScheduleForm(formData: FormData): ScheduleFormValues {
  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    amount: read("amount"),
    currency: read("currency").toUpperCase(),
    intervalMonths: read("intervalMonths"),
    firstDue: read("firstDue"),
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
  if (!DATE.test(values.firstDue)) {
    return { ok: false, error: "Choose the first due date" };
  }
  const [whole, cents = ""] = values.amount.split(".");
  return {
    ok: true,
    input: {
      customerId,
      amountMinor: Number(whole) * 100 + Number(cents.padEnd(2, "0")),
      currency: values.currency,
      intervalMonths: Number(values.intervalMonths),
      nextDueAt: new Date(`${values.firstDue}T00:00:00Z`),
    },
  };
}
