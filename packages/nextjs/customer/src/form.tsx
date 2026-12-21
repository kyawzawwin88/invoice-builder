"use client";

import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useEffect, useId } from "react";
import type { CustomerFormState } from "./actions";
import { InvoiceDefaultsFields, ReminderScheduleField } from "./form-fields";
import { createFieldHelpers, type FieldHelpers } from "./form-helpers";
import { limitMessage } from "./plan";
import type { CustomerOption } from "./service";
import { TaxIdCheckText, type TaxIdCheck } from "./tax-id-status";
import { LABELS, type FieldName, type FieldValues } from "./validation";

interface CustomerFormProps {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  initial: FieldValues;
  /** The saved tax ID check, shown beside the tax ID when editing; absent when adding. */
  taxIdCheck?: TaxIdCheck;
  submitLabel: string;
  /** Called once for each customer the action reports as created in place. */
  onCreated?: (customer: CustomerOption) => void;
  /** Called after each saved edit. */
  onSaved?: () => void;
  /** Shows a Cancel button beside the submit button. */
  onCancel?: () => void;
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

function IdentityFields({
  values,
  helpers,
  taxIdCheck,
}: Readonly<{ values: FieldValues; helpers: FieldHelpers; taxIdCheck?: TaxIdCheck }>) {
  const { describe, error, warning } = helpers;
  return TEXT_FIELDS.map(({ name, type = "text", autoComplete }) => (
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
  ));
}

interface Tracked {
  state: CustomerFormState;
  /** Counts saves, so every rejected save remounts the fields and tabs even when its result repeats. */
  revision: number;
}

function FormActions({
  state,
  pending,
  submitLabel,
  onCancel,
}: Readonly<{ state: CustomerFormState; pending: boolean } & Pick<CustomerFormProps, "submitLabel" | "onCancel">>) {
  return (
    <>
      {state?.limitReached ? <p role="alert">{limitMessage(state.limitReached)}</p> : null}
      {state?.saved ? <output>Customer saved</output> : null}
      {state?.created ? <output>Customer added</output> : null}
      <div className="ib-form-actions">
        <GlassButton type="submit" variant="neutral" disabled={pending}>
          {submitLabel}
        </GlassButton>
        {Object.keys(state?.warnings ?? {}).length > 0 ? (
          <GlassButton type="submit" variant="glass" name="confirmDuplicate" value="1" disabled={pending}>
            Save anyway
          </GlassButton>
        ) : null}
        {onCancel ? (
          <GlassButton type="button" onClick={onCancel}>
            Cancel
          </GlassButton>
        ) : null}
      </div>
    </>
  );
}

/** Generic customer form: it renders the fields and echoes server errors, and holds no rules. */
export function CustomerForm({
  action,
  initial,
  taxIdCheck,
  submitLabel,
  onCreated,
  onSaved,
  onCancel,
}: Readonly<CustomerFormProps>) {
  const [{ state, revision }, formAction, pending] = useActionState<Tracked, FormData>(
    async (previous, data) => ({
      state: await action(previous.state, data),
      revision: previous.revision + 1,
    }),
    { state: undefined, revision: 0 },
  );
  const formId = useId();
  const created = state?.created;
  useEffect(() => {
    if (created) {
      onCreated?.(created);
    }
  }, [created, onCreated]);
  useEffect(() => {
    if (state?.saved) {
      onSaved?.();
    }
  }, [state, onSaved]);
  const values = state?.values ?? initial;
  const errors = state?.errors ?? {};
  const helpers = createFieldHelpers(errors, state?.warnings ?? {}, formId);
  // React resets an uncontrolled form after its action; remounting on each save makes the reset land on the returned values.
  const key = `${revision}:${JSON.stringify(values)}`;
  return (
    <form id={formId} action={formAction} noValidate>
      <div key={key}>
        <IdentityFields values={values} helpers={helpers} taxIdCheck={taxIdCheck} />
        <InvoiceDefaultsFields values={values} helpers={helpers} />
        <ReminderScheduleField values={values} helpers={helpers} />
      </div>
      <FormActions state={state} pending={pending} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}
