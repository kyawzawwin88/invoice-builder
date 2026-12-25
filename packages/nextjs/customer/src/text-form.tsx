"use client";

import { useActionState, useEffect } from "react";
import type { TextFormState } from "./actions";
import { useLocale } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { localizeMessage } from "./localize";
import { TEXT_ERRORS } from "./messages/text-errors";
import { GlassButton, GlassInput, GlassTextarea } from "@invoice-builder/nextjs-app-shell";

interface TextFormProps {
  action: (state: TextFormState, formData: FormData) => Promise<TextFormState>;
  /** The field's form name: `text` for notes, `tag` for tags. */
  name: string;
  label: string;
  initial: string;
  /** Distinguishes this form's field ids from the other forms on the page. */
  idPrefix: string;
  submitLabel: string;
  savedLabel: string;
  /** Renders a textarea instead of a single line. */
  multiline?: boolean;
  /** Set when editing an existing note. */
  hiddenId?: { name: string; value: string };
  /** Existing values offered while typing. */
  suggestions?: readonly string[];
  /** Called after a successful save, for example to refresh the list beside the form. */
  onSaved?: () => void;
}

/** Generic one-field form: it renders the field and echoes the server's error, and holds no rules. */
export function TextForm({
  action,
  name,
  label,
  initial,
  idPrefix,
  submitLabel,
  savedLabel,
  multiline,
  hiddenId,
  suggestions,
  onSaved,
}: Readonly<TextFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const locale = useLocale();
  const value = state?.value ?? initial;
  useEffect(() => {
    if (state?.saved) {
      onSaved?.();
    }
  }, [state, onSaved]);
  const fieldId = `${idPrefix}-${name}`;
  const listId = suggestions?.length ? `${fieldId}-list` : undefined;
  const invalid = state?.error
    ? { "aria-invalid": true as const, "aria-describedby": `${fieldId}-error` }
    : {};
  const common = { id: fieldId, name, defaultValue: value, autoComplete: "off", ...invalid };

  return (
    <form action={formAction} noValidate>
      {/* Remount on the returned value so React's post-action form reset lands on it. */}
      <div key={value}>
        {hiddenId ? <input type="hidden" name={hiddenId.name} value={hiddenId.value} /> : null}
        <label htmlFor={fieldId}>{label}</label>
        {multiline ? (
          <GlassTextarea {...common} rows={3} />
        ) : (
          <GlassInput {...common} type="text" list={listId} />
        )}
        {listId ? (
          <datalist id={listId}>
            {suggestions?.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        ) : null}
        {state?.error ? (
          <p id={`${fieldId}-error`} role="alert">
            {localizeMessage(TEXT_ERRORS, state.error, locale)}
          </p>
        ) : null}
      </div>
      {state?.saved ? <output>{savedLabel}</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {submitLabel}
      </GlassButton>
    </form>
  );
}
