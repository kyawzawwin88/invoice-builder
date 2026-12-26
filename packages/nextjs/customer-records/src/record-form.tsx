"use client";

import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useActionState } from "react";
import type { RecordFormState } from "./actions";
import type { RecordKind, RecordValues } from "./definition";
import { wordsOf } from "./localized-kind";
import { RECORD_FORM_TEXT } from "./messages/records";
import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";

export interface ReferenceOption {
  id: string;
  label: string;
}

interface RecordFormProps {
  kind: RecordKind;
  action: (state: RecordFormState, formData: FormData) => Promise<RecordFormState>;
  initial: RecordValues;
  /** Set when editing; the record's id travels with the form. */
  recordId?: string;
  /** Distinguishes this form's field ids from the other forms on the page. */
  idPrefix: string;
  submitLabel: string;
  /** Per referenced record kind, the choices a `reference` field offers. */
  references: Readonly<Record<string, readonly ReferenceOption[]>>;
}

const INPUT_TYPES = { text: "text", date: "date", amount: "text", percent: "text" } as const;

type ChoiceField = Extract<RecordKind["fields"][number], { type: "select" | "reference" }>;

type Words = ReturnType<typeof wordsOf>;

/** The options a choice field offers; an optional field also offers "None". */
function choices(field: ChoiceField, references: RecordFormProps["references"], words: Words, none: string) {
  const options =
    field.type === "select"
      ? field.options.map((option) => ({ value: option, label: words.option(option) }))
      : (references[field.refKind] ?? []).map(({ id, label }) => ({ value: id, label }));
  return field.required ? options : [{ value: "", label: none }, ...options];
}

interface FieldProps {
  field: RecordKind["fields"][number];
  id: string;
  value: string;
  references: RecordFormProps["references"];
  words: Words;
}

function Field({ field, id, value, references, words }: Readonly<FieldProps>) {
  const t = useMessages(RECORD_FORM_TEXT);
  if (field.type === "select" || field.type === "reference") {
    return (
      <GlassSelect
        label={words.field(field.name)}
        options={choices(field, references, words, t("none"))}
        id={id}
        name={field.name}
        defaultValue={value}
      />
    );
  }
  return (
    <div>
      <label htmlFor={id}>{words.field(field.name)}</label>
      <GlassInput
        id={id}
        name={field.name}
        type={INPUT_TYPES[field.type]}
        inputMode={field.type === "amount" || field.type === "percent" ? "decimal" : undefined}
        defaultValue={value}
        autoComplete="off"
      />
    </div>
  );
}

/** Renders the fields of a definition and echoes the server's error; it holds no rules. */
export function RecordForm({ kind, action, initial, recordId, idPrefix, submitLabel, references }: Readonly<RecordFormProps>) {
  const [state, formAction, pending] = useActionState(action, {});
  const locale = useLocale();
  const t = useMessages(RECORD_FORM_TEXT);
  const words = wordsOf(kind, locale.language);
  const values = state.values ?? initial;
  return (
    <form action={formAction} noValidate>
      {/* Remount on the returned values so React's post-action form reset lands on them. */}
      <div key={JSON.stringify(values)}>
        {recordId ? <input type="hidden" name="recordId" value={recordId} /> : null}
        {kind.fields.map((field) => (
          <Field
            key={field.name}
            field={field}
            id={`${idPrefix}-${field.name}`}
            value={values[field.name]}
            references={references}
            words={words}
          />
        ))}
      </div>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.saved ? <output>{t("saved")}</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {submitLabel}
      </GlassButton>
    </form>
  );
}
