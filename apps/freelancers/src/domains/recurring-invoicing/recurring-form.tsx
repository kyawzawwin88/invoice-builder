"use client";

import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useActionState, useState, type ComponentProps } from "react";
import { RECURRING_ERRORS, RECURRING_MESSAGES } from "./messages";
import { type ScheduleFormState, type ScheduleItem } from "./schedule-form";

export type SaveSchedule = (state: ScheduleFormState, formData: FormData) => Promise<ScheduleFormState>;

interface RecurringInvoiceFormProps {
  action: SaveSchedule;
  /** The saved schedule to edit. */
  item: ScheduleItem;
}

function Field({ id, label, ...input }: Readonly<{ label: string } & ComponentProps<typeof GlassInput>>) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <GlassInput id={id} autoComplete="off" {...input} />
    </div>
  );
}

/** Edits a schedule saved with a typed amount. It renders the fields and holds no rules. */
export function RecurringInvoiceForm({ action, item }: Readonly<RecurringInvoiceFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const t = useMessages(RECURRING_MESSAGES);
  const { language } = useLocale();
  // The page arrives refreshed with a successful save, so the saved item is newer than what was typed.
  const values = state?.error ? state.values : item.values;
  // Counts results, so two saves in a row still put the fields back on `values`.
  const [seen, setSeen] = useState({ state, results: 0 });
  if (seen.state !== state) {
    setSeen({ state, results: seen.results + 1 });
  }
  const id = (name: string) => `recurring-${item.id}-${name}`;
  const described = state?.error ? { "aria-describedby": id("error") } : {};

  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="scheduleId" value={item.id} />
      <div key={`${seen.results}-${JSON.stringify(values)}`}>
        <Field id={id("name")} label={t("name")} name="name" type="text" maxLength={80} defaultValue={values.name} />
        <Field
          id={id("amount")}
          label={t("amount")}
          name="amount"
          type="text"
          inputMode="decimal"
          defaultValue={values.amount}
          {...described}
        />
        <Field id={id("currency")} label={t("currency")} name="currency" type="text" maxLength={3} defaultValue={values.currency} />
        <Field
          id={id("interval")}
          label={t("interval")}
          name="intervalMonths"
          type="number"
          min={1}
          max={12}
          defaultValue={values.intervalMonths}
        />
        <Field id={id("due")} label={t("nextDue")} name="nextDue" type="date" defaultValue={values.nextDue} />
      </div>
      {state?.error ? (
        <p id={id("error")} role="alert">
          {translateStored(RECURRING_ERRORS, language, state.error)}
        </p>
      ) : null}
      {state?.saved ? <output>{t("saved")}</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {t("save")}
      </GlassButton>
    </form>
  );
}
