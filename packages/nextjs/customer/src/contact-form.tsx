"use client";

import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useActionState } from "react";
import type { ContactFormState } from "./actions";
import {
  CONTACT_LABELS,
  RECIPIENT_KINDS,
  RECIPIENT_LABELS,
  type ContactFieldName,
  type ContactValues,
} from "./contacts";

interface ContactFormProps {
  action: (state: ContactFormState, formData: FormData) => Promise<ContactFormState>;
  initial: ContactValues;
  /** Set when editing an existing contact. */
  contactId?: string;
  /** Distinguishes this form's field ids from the other contact forms on the page. */
  idPrefix: string;
  submitLabel: string;
}

const TEXT_FIELDS: { name: "name" | "email" | "role"; type?: string; autoComplete: string }[] = [
  { name: "name", autoComplete: "off" },
  { name: "email", type: "email", autoComplete: "off" },
  { name: "role", autoComplete: "off" },
];

/** Generic contact form: it renders the fields and echoes server errors, and holds no rules. */
export function ContactForm({
  action,
  initial,
  contactId,
  idPrefix,
  submitLabel,
}: Readonly<ContactFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values ?? initial;
  const errors = state?.errors ?? {};

  function describe(name: ContactFieldName) {
    return errors[name]
      ? { "aria-invalid": true as const, "aria-describedby": `${idPrefix}-${name}-error` }
      : {};
  }

  function error(name: ContactFieldName) {
    return errors[name] ? (
      <p id={`${idPrefix}-${name}-error`} role="alert">
        {errors[name]}
      </p>
    ) : null;
  }

  return (
    <form action={formAction} noValidate>
      {/* React resets an uncontrolled form after its action; remounting on the returned values makes the reset land on them. */}
      <div key={JSON.stringify(values)}>
        {contactId ? <input type="hidden" name="contactId" value={contactId} /> : null}
        {TEXT_FIELDS.map(({ name, type = "text", autoComplete }) => (
          <div key={name}>
            <label htmlFor={`${idPrefix}-${name}`}>{CONTACT_LABELS[name]}</label>
            <GlassInput
              id={`${idPrefix}-${name}`}
              name={name}
              type={type}
              autoComplete={autoComplete}
              defaultValue={values[name]}
              {...describe(name)}
            />
            {error(name)}
          </div>
        ))}
        <div>
          <label htmlFor={`${idPrefix}-recipient`}>{CONTACT_LABELS.recipient}</label>
          <GlassSelect
            id={`${idPrefix}-recipient`}
            name="recipient"
            defaultValue={values.recipient}
            {...describe("recipient")}
          >
            {RECIPIENT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {RECIPIENT_LABELS[kind]}
              </option>
            ))}
          </GlassSelect>
          {error("recipient")}
        </div>
      </div>
      {errors.form ? <p role="alert">{errors.form}</p> : null}
      {state?.saved ? <output>Contact saved</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {submitLabel}
      </GlassButton>
    </form>
  );
}
