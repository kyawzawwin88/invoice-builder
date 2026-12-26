"use client";

import { GlassInput } from "@invoice-builder/nextjs-app-shell";
import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { ComponentProps } from "react";
import { RECURRING_ERRORS, RECURRING_MESSAGES } from "./messages";
import type { ScheduleFormValues, TemplateErrors } from "./schedule-form";

type ScheduleField = "name" | "intervalMonths" | "nextDue";

interface ScheduleFieldsProps {
  idPrefix: string;
  /** A saved series has a next due date; a new one has a first one. */
  editing: boolean;
  values: ScheduleFormValues;
  errors: TemplateErrors;
  onChange: (name: ScheduleField, value: string) => void;
}

type FieldProps = Readonly<{ id: string; label: string; error?: string } & ComponentProps<typeof GlassInput>>;

function Field({ id, label, error, ...input }: FieldProps) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <GlassInput
        id={id}
        autoComplete="off"
        {...input}
        {...(error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {})}
      />
      {error ? (
        <p id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The name of the series and when its invoices fall due. */
export function ScheduleFields({ idPrefix, editing, values, errors, onChange }: Readonly<ScheduleFieldsProps>) {
  const t = useMessages(RECURRING_MESSAGES);
  const { language } = useLocale();
  const bound = (name: ScheduleField) => ({
    id: `${idPrefix}${name}`,
    name,
    value: values[name],
    error: errors[name] && translateStored(RECURRING_ERRORS, language, errors[name]),
    onChange: (event: { target: { value: string } }) => onChange(name, event.target.value),
  });

  return (
    <section className="ib-card ib-panel" aria-labelledby={`${idPrefix}schedule-title`}>
      <div className="ib-panel__head">
        <h2 id={`${idPrefix}schedule-title`}>{t("schedule")}</h2>
      </div>
      <div className="ib-field-grid">
        <Field {...bound("name")} label={t("name")} type="text" maxLength={80} />
        <Field {...bound("intervalMonths")} label={t("interval")} type="number" min={1} max={12} />
        <Field {...bound("nextDue")} label={t(editing ? "nextDue" : "firstDue")} type="date" />
      </div>
    </section>
  );
}
