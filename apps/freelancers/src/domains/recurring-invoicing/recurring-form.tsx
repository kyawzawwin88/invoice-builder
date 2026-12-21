"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { ScheduleFormState, ScheduleRow } from "./schedule-form";
import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";

interface RecurringInvoiceFormProps {
  action: (state: ScheduleFormState, formData: FormData) => Promise<ScheduleFormState>;
  /** What is already set up for the customer, next due first. */
  schedules: readonly ScheduleRow[];
}

function ScheduleTable({ schedules }: Readonly<Pick<RecurringInvoiceFormProps, "schedules">>) {
  if (schedules.length === 0) {
    return <p>No recurring invoices for this customer yet.</p>;
  }
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">Recurring invoices, next due first</caption>
      <thead>
        <tr>
          <th scope="col">Next due</th>
          <th scope="col">Repeats</th>
          <th scope="col">Amount</th>
        </tr>
      </thead>
      <tbody>
        {schedules.map(({ id, nextDue, frequency, amount }) => (
          <tr key={id}>
            <th scope="row">{nextDue}</th>
            <td data-label="Repeats">{frequency}</td>
            <td data-label="Amount">{amount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Lists the recurring invoices of one customer and sets up another. When that customer has autopay on, each period
 * it falls due is charged automatically by the scheduled run.
 */
export function RecurringInvoiceForm({ action, schedules }: Readonly<RecurringInvoiceFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const router = useRouter();
  // A saved schedule moves to the list; the empty form keeps a second click from adding it twice.
  const values = state?.saved ? undefined : state?.values;

  useEffect(() => {
    if (state?.saved) {
      router.refresh();
    }
  }, [state, router]);

  return (
    <section aria-labelledby="recurring">
      <h2 id="recurring">Recurring invoice</h2>
      <p>Charged automatically each period when autopay is on for this customer.</p>
      <ScheduleTable schedules={schedules} />
      <h3>Add a recurring invoice</h3>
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
