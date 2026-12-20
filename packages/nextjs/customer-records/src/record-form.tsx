"use client";

import { useActionState } from "react";
import type { RecordFormState } from "./actions";
import type { RecordKind, RecordValues } from "./definition";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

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

const INPUT_TYPES = { text: "text", date: "date", amount: "text", select: "text", reference: "text" } as const;

/** Renders the fields of a definition and echoes the server's error; it holds no rules. */
export function RecordForm({ kind, action, initial, recordId, idPrefix, submitLabel, references }: Readonly<RecordFormProps>) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initial;
  return (
    <form action={formAction} noValidate>
      {/* Remount on the returned values so React's post-action form reset lands on them. */}
      <div key={JSON.stringify(values)}>
        {recordId ? <input type="hidden" name="recordId" value={recordId} /> : null}
        {kind.fields.map((field) => {
          const id = `${idPrefix}-${field.name}`;
          return (
            <p key={field.name}>
              <label htmlFor={id}>{field.label}</label>
              {field.type === "select" || field.type === "reference" ? (
                <select id={id} name={field.name} defaultValue={values[field.name]}>
                  {field.required ? null : <option value="">None</option>}
                  {(field.type === "select" ? field.options.map((option) => ({ id: option, label: option })) : (references[field.refKind] ?? [])).map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  name={field.name}
                  type={INPUT_TYPES[field.type]}
                  inputMode={field.type === "amount" ? "decimal" : undefined}
                  defaultValue={values[field.name]}
                  autoComplete="off"
                />
              )}
            </p>
          );
        })}
      </div>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.saved ? <output>Saved</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {submitLabel}
      </GlassButton>
    </form>
  );
}
