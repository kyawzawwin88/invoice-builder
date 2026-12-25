"use client";

import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useActionState, useEffect, useState } from "react";
import type { ContactFormState } from "./actions";
import { RECIPIENT_KINDS, type ContactFieldName, type ContactValues } from "./contacts";
import { CONTACT_FIELDS, CONTACTS_TEXT, RECIPIENT_MESSAGES } from "./messages/contacts";

interface ContactFormProps {
  action: (state: ContactFormState, formData: FormData) => Promise<ContactFormState>;
  initial: ContactValues;
  /** Set when editing an existing contact. */
  contactId?: string;
  /** Distinguishes this form's field ids from the other contact forms on the page. */
  idPrefix: string;
  submitLabel: string;
  /** Called after a successful save, for example to refresh the list beside the form. */
  onSaved?: () => void;
}

const TEXT_FIELDS: { name: "name" | "email" | "role"; type?: string; autoComplete: string }[] = [
  { name: "name", autoComplete: "off" },
  { name: "email", type: "email", autoComplete: "off" },
  { name: "role", autoComplete: "off" },
];

interface ContactFieldsProps {
  values: ContactValues;
  errors: NonNullable<NonNullable<ContactFormState>["errors"]>;
  idPrefix: string;
}

/** The inputs of one contact, each with the server's error beside it. */
function ContactFields({ values, errors, idPrefix }: Readonly<ContactFieldsProps>) {
  const label = useMessages(CONTACT_FIELDS);
  const recipient = useMessages(RECIPIENT_MESSAGES);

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
    <>
      {TEXT_FIELDS.map(({ name, type = "text", autoComplete }) => (
        <div key={name}>
          <label htmlFor={`${idPrefix}-${name}`}>{label(name)}</label>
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
        <GlassSelect
          label={label("recipient")}
          options={RECIPIENT_KINDS.map((kind) => ({ value: kind, label: recipient(kind) }))}
          id={`${idPrefix}-recipient`}
          name="recipient"
          defaultValue={values.recipient}
          {...describe("recipient")}
        />
        {error("recipient")}
      </div>
    </>
  );
}

/** Generic contact form: it renders the fields and echoes server errors, and holds no rules. */
export function ContactForm({
  action,
  initial,
  contactId,
  idPrefix,
  submitLabel,
  onSaved,
}: Readonly<ContactFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const t = useMessages(CONTACTS_TEXT);
  // An added contact leaves the form ready for the next one, with its usual recipient choice.
  const added = state?.saved && !contactId;
  const values = state && !added ? state.values : initial;
  const errors = state?.errors ?? {};
  // Counts results, so two adds in a row still remount the fields and reset the recipient choice.
  const [seen, setSeen] = useState({ state, results: 0 });
  if (seen.state !== state) {
    setSeen({ state, results: seen.results + 1 });
  }
  useEffect(() => {
    if (state?.saved) {
      onSaved?.();
    }
  }, [state, onSaved]);

  return (
    <form action={formAction} noValidate>
      {/* React resets an uncontrolled form after its action; remounting on the returned values makes the reset land on them. */}
      <div key={`${seen.results}-${JSON.stringify(values)}`}>
        {contactId ? <input type="hidden" name="contactId" value={contactId} /> : null}
        <ContactFields values={values} errors={errors} idPrefix={idPrefix} />
      </div>
      {errors.form ? <p role="alert">{errors.form}</p> : null}
      {state?.saved ? <output>{t("saved")}</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {submitLabel}
      </GlassButton>
    </form>
  );
}
