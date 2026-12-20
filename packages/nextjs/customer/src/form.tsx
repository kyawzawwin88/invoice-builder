"use client";

import { GlassButton, GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useEffect } from "react";
import type { CustomerFormState } from "./actions";
import { limitMessage } from "./plan";
import type { CustomerOption } from "./service";
import { TaxIdCheckText, type TaxIdCheck } from "./tax-id-status";
import {
  CURRENCIES,
  LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  REMINDER_LABELS,
  REMINDER_SCHEDULES,
  type FieldName,
  type FieldValues,
} from "./validation";

interface CustomerFormProps {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  initial: FieldValues;
  /** The saved tax ID check, shown beside the tax ID on the edit page; absent when adding. */
  taxIdCheck?: TaxIdCheck;
  submitLabel: string;
  /** Called once for each customer the action reports as created in place. */
  onCreated?: (customer: CustomerOption) => void;
}

const TEXT_FIELDS: { name: FieldName; type?: string; autoComplete?: string }[] = [
  { name: "name", autoComplete: "organization" },
  { name: "billingEmail", type: "email", autoComplete: "email" },
  { name: "line1", autoComplete: "address-line1" },
  { name: "line2", autoComplete: "address-line2" },
  { name: "city", autoComplete: "address-level2" },
  { name: "region", autoComplete: "address-level1" },
  { name: "postalCode", autoComplete: "postal-code" },
  { name: "country", autoComplete: "country-name" },
  { name: "taxId" },
];

/** Generic customer form: it renders the fields and echoes server errors, and holds no rules. */
export function CustomerForm({
  action,
  initial,
  taxIdCheck,
  submitLabel,
  onCreated,
}: Readonly<CustomerFormProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const created = state?.created;
  useEffect(() => {
    if (created) {
      onCreated?.(created);
    }
  }, [created, onCreated]);
  const values = state?.values ?? initial;
  const errors = state?.errors ?? {};
  const warnings = state?.warnings ?? {};

  function describe(name: FieldName) {
    const ids = [errors[name] && `${name}-error`, warnings[name] && `${name}-warning`].filter(
      Boolean,
    );
    return {
      ...(errors[name] ? { "aria-invalid": true } : {}),
      ...(ids.length > 0 ? { "aria-describedby": ids.join(" ") } : {}),
    };
  }

  function error(name: FieldName) {
    return errors[name] ? (
      <p id={`${name}-error`} role="alert">
        {errors[name]}
      </p>
    ) : null;
  }

  function warning(name: FieldName) {
    return warnings[name] ? (
      <p id={`${name}-warning`} role="status" className="ib-warning">
        {warnings[name]}
      </p>
    ) : null;
  }

  return (
    <form action={formAction} noValidate>
      {/* React resets an uncontrolled form after its action; remounting on the returned values makes the reset land on them. */}
      <div key={JSON.stringify(values)}>
        {TEXT_FIELDS.map(({ name, type = "text", autoComplete }) => (
          <div key={name}>
            <label htmlFor={name}>{LABELS[name]}</label>
            <GlassInput
              id={name}
              name={name}
              type={type}
              autoComplete={autoComplete}
              defaultValue={values[name]}
              {...describe(name)}
            />
            {error(name)}
            {warning(name)}
            {name === "taxId" && taxIdCheck ? (
              <p>
                <TaxIdCheckText check={taxIdCheck} />
              </p>
            ) : null}
          </div>
        ))}
        <div>
          <label htmlFor="defaultCurrency">{LABELS.defaultCurrency}</label>
          <GlassSelect
            id="defaultCurrency"
            name="defaultCurrency"
            defaultValue={values.defaultCurrency}
            {...describe("defaultCurrency")}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </GlassSelect>
          {error("defaultCurrency")}
        </div>
        <div>
          <label htmlFor="defaultPaymentTerms">{LABELS.defaultPaymentTerms}</label>
          <GlassInput
            id="defaultPaymentTerms"
            name="defaultPaymentTerms"
            type="text"
            inputMode="numeric"
            defaultValue={values.defaultPaymentTerms}
            {...describe("defaultPaymentTerms")}
          />
          {error("defaultPaymentTerms")}
        </div>
        <div>
          <label htmlFor="defaultTaxRate">{LABELS.defaultTaxRate}</label>
          <GlassInput
            id="defaultTaxRate"
            name="defaultTaxRate"
            type="text"
            inputMode="decimal"
            defaultValue={values.defaultTaxRate}
            {...describe("defaultTaxRate")}
          />
          {error("defaultTaxRate")}
        </div>
        <div>
          <label htmlFor="defaultLanguage">{LABELS.defaultLanguage}</label>
          <GlassSelect
            id="defaultLanguage"
            name="defaultLanguage"
            defaultValue={values.defaultLanguage}
            {...describe("defaultLanguage")}
          >
            <option value="">No default</option>
            {LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_LABELS[code]}
              </option>
            ))}
          </GlassSelect>
          {error("defaultLanguage")}
        </div>
        <div>
          <label htmlFor="defaultReminderSchedule">{LABELS.defaultReminderSchedule}</label>
          <GlassSelect
            id="defaultReminderSchedule"
            name="defaultReminderSchedule"
            defaultValue={values.defaultReminderSchedule}
            {...describe("defaultReminderSchedule")}
          >
            <option value="">No default</option>
            {REMINDER_SCHEDULES.map((code) => (
              <option key={code} value={code}>
                {REMINDER_LABELS[code]}
              </option>
            ))}
          </GlassSelect>
          {error("defaultReminderSchedule")}
        </div>
      </div>
      {state?.limitReached ? <p role="alert">{limitMessage(state.limitReached)}</p> : null}
      {state?.saved ? <output>Customer saved</output> : null}
      {created ? <output>Customer added</output> : null}
      <GlassButton type="submit" disabled={pending}>
        {submitLabel}
      </GlassButton>
      {Object.keys(warnings).length > 0 ? (
        <GlassButton type="submit" name="confirmDuplicate" value="1" disabled={pending}>
          Save anyway
        </GlassButton>
      ) : null}
    </form>
  );
}
