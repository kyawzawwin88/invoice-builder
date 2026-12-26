"use client";

import { GlassButton } from "@invoice-builder/nextjs-app-shell";
import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import {
  EditorFields,
  LineItemsEditor,
  previewTotals,
  type FieldChange,
} from "@invoice-builder/nextjs-invoice/views";
import { useActionState, useState } from "react";
import { RECURRING_ERRORS, RECURRING_MESSAGES } from "./messages";
import type { SaveSchedule } from "./recurring-form";
import {
  EMPTY_SCHEDULE,
  type ScheduleFormState,
  type ScheduleFormValues,
  type ScheduleItem,
  type TemplateText,
} from "./schedule-form";
import { ScheduleFields } from "./schedule-fields";

/** What the form posts when nothing was typed, by field name; used to notice unsaved changes. */
export function templateFormValues(schedule: ScheduleFormValues, { fields, lineItems }: TemplateText) {
  const { name, intervalMonths, nextDue } = schedule;
  // The page fixes the customer, so the form does not post it.
  const defaults = Object.fromEntries(Object.entries(fields).filter(([field]) => field !== "customerId"));
  return { name, intervalMonths, nextDue, ...defaults, lineItems: JSON.stringify(lineItems) };
}

interface FieldsProps {
  item?: ScheduleItem;
  /** What the fields start with: the saved series, or the customer's defaults. */
  initial: TemplateText;
  state: ScheduleFormState;
  pending: boolean;
  formAction: (formData: FormData) => void;
}

/** Holds what is typed, so a refused save keeps it. */
function TemplateFields({ item, initial, state, pending, formAction }: Readonly<FieldsProps>) {
  const [schedule, setSchedule] = useState(item?.values ?? EMPTY_SCHEDULE);
  const [values, setValues] = useState(initial.fields);
  const [lineItems, setLineItems] = useState(initial.lineItems);
  const idPrefix = `recurring-${item?.id ?? "new"}-`;
  const t = useMessages(RECURRING_MESSAGES);
  const { language } = useLocale();
  const translate = (text: string) => translateStored(RECURRING_ERRORS, language, text);
  const errors = Object.fromEntries(Object.entries(state?.errors ?? {}).map(([field, text]) => [field, translate(text as string)]));
  const change: FieldChange = (name, value) => setValues((current) => ({ ...current, [name]: value }));

  return (
    <form action={formAction} noValidate className="ib-invoice-form">
      {item ? <input type="hidden" name="scheduleId" value={item.id} /> : null}
      <ScheduleFields
        idPrefix={idPrefix}
        editing={Boolean(item)}
        values={schedule}
        errors={errors}
        onChange={(name, value) => setSchedule((current) => ({ ...current, [name]: value }))}
      />
      <EditorFields idPrefix={idPrefix} values={values} errors={errors} onChange={change} />
      <LineItemsEditor
        items={lineItems}
        errors={state?.lineItemErrors}
        missingError={errors.lineItems}
        currency={values.currency}
        totals={previewTotals(lineItems, values.currency, values.taxRate)}
        onChange={setLineItems}
      />
      {state?.error ? <p role="alert">{translate(state.error)}</p> : null}
      <div className="ib-form-actions ib-invoice-form__actions">
        {state?.saved ? <output>{t("saved")}</output> : null}
        <GlassButton type="submit" disabled={pending}>
          {t(item ? "save" : "add")}
        </GlassButton>
      </div>
    </form>
  );
}

interface TemplateFormProps {
  action: SaveSchedule;
  /** The saved series to edit; absent for a new one. */
  item?: ScheduleItem;
  /** What a new series starts from. */
  blank: TemplateText;
}

/** Adds a series template, or edits the given one. It renders the fields and holds no rules. */
export function TemplateForm({ action, item, blank }: Readonly<TemplateFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Counts successful saves, so each one puts the fields back on the saved or blank values.
  const [seen, setSeen] = useState({ state, saves: 0 });
  if (seen.state !== state) {
    setSeen({ state, saves: seen.saves + (state?.saved ? 1 : 0) });
  }
  const initial = item?.template ?? blank;

  return (
    <TemplateFields
      key={`${seen.saves}-${JSON.stringify([item?.values, initial])}`}
      item={item}
      initial={initial}
      state={state}
      pending={pending}
      formAction={formAction}
    />
  );
}
