"use client";

import { useActionState } from "react";
import type { ScheduleFormState } from "./schedule-form";
import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";

interface RecurringInvoiceFormProps {
  action: (state: ScheduleFormState, formData: FormData) => Promise<ScheduleFormState>;
}

/**
 * Sets up a recurring invoice for one customer. When that customer has autopay on, each period
 * it falls due is charged automatically by the scheduled run.
 */
export function RecurringInvoiceForm({ action }: Readonly<RecurringInvoiceFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values;
  return (
    <section aria-labelledby="recurring">
      <h2 id="recurring">Recurring invoice</h2>
      <p>Charged automatically each period when autopay is on for this customer.</p>
      {state?.saved ? <output>Recurring invoice saved.</output> : null}
      {state?.error ? (
        <p id="recurring-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <form action={formAction} noValidate>
        <label htmlFor="recurring-amount">Amount (for example 42.00)</label>
        <GlassInput
          id="recurring-amount"
          name="amount"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={values?.amount ?? ""}
          {...(state?.error ? { "aria-describedby": "recurring-error" } : {})}
        />
        <label htmlFor="recurring-currency">Currency</label>
        <GlassInput id="recurring-currency" name="currency" type="text" maxLength={3} defaultValue={values?.currency ?? "USD"} />
        <label htmlFor="recurring-interval">Repeats every (months)</label>
        <GlassInput
          id="recurring-interval"
          name="intervalMonths"
          type="number"
          min={1}
          max={12}
          defaultValue={values?.intervalMonths ?? "1"}
        />
        <label htmlFor="recurring-first-due">First due date</label>
        <GlassInput id="recurring-first-due" name="firstDue" type="date" defaultValue={values?.firstDue ?? ""} />
        <GlassButton type="submit" disabled={pending}>
          Save recurring invoice
        </GlassButton>
      </form>
    </section>
  );
}
