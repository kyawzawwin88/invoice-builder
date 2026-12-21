"use client";

import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useState, type ComponentProps } from "react";
import { EMPTY_SCHEDULE, type ScheduleFormState, type ScheduleItem } from "./schedule-form";

export type SaveSchedule = (state: ScheduleFormState, formData: FormData) => Promise<ScheduleFormState>;

interface RecurringInvoiceFormProps {
  action: SaveSchedule;
  /** The saved recurring invoice to edit; absent for a new one. */
  item?: ScheduleItem;
}

const STATUSES = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
];

function Field({ id, label, ...input }: Readonly<{ label: string } & ComponentProps<typeof GlassInput>>) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <GlassInput id={id} autoComplete="off" {...input} />
    </div>
  );
}

/** Adds a recurring invoice, or edits the given one. It renders the fields and holds no rules. */
export function RecurringInvoiceForm({ action, item }: Readonly<RecurringInvoiceFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // The page arrives refreshed with a successful save, so the saved item is newer than what was typed.
  const values = state?.error ? state.values : (item?.values ?? EMPTY_SCHEDULE);
  // Counts results, so two saves in a row still put the fields back on `values`.
  const [seen, setSeen] = useState({ state, results: 0 });
  if (seen.state !== state) {
    setSeen({ state, results: seen.results + 1 });
  }
  const id = (name: string) => `recurring-${item?.id ?? "new"}-${name}`;
  const described = state?.error ? { "aria-describedby": id("error") } : {};

  return (
    <form action={formAction} noValidate>
      {item ? <input type="hidden" name="scheduleId" value={item.id} /> : null}
      <div key={`${seen.results}-${JSON.stringify(values)}`}>
        <Field id={id("name")} label="Name (for example Website hosting)" name="name" type="text" maxLength={80} defaultValue={values.name} />
        <Field
          id={id("amount")}
          label="Amount (for example 42.00)"
          name="amount"
          type="text"
          inputMode="decimal"
          defaultValue={values.amount}
          {...described}
        />
        <Field id={id("currency")} label="Currency" name="currency" type="text" maxLength={3} defaultValue={values.currency} />
        <Field
          id={id("interval")}
          label="Repeats every (months)"
          name="intervalMonths"
          type="number"
          min={1}
          max={12}
          defaultValue={values.intervalMonths}
        />
        <Field id={id("due")} label={item ? "Next due date" : "First due date"} name="nextDue" type="date" defaultValue={values.nextDue} />
        {item ? (
          <GlassSelect label="Status" options={STATUSES} id={id("status")} name="status" defaultValue={values.status} />
        ) : (
          <input type="hidden" name="status" value="active" />
        )}
      </div>
      {state?.error ? (
        <p id={id("error")} role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.saved ? <output>Recurring invoice saved.</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {item ? "Save recurring invoice" : "Add recurring invoice"}
      </GlassButton>
    </form>
  );
}
