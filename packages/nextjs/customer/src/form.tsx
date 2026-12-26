"use client";

import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { useActionState, useEffect, useId } from "react";
import type { CustomerFormState } from "./actions";
import { InvoiceDefaultsFields, ReminderScheduleField } from "./form-fields";
import { createFieldHelpers, type FieldHelpers } from "./form-helpers";
import { FIELD_LABELS } from "./messages/fields";
import { FORM_TEXT } from "./messages/form";
import { PLAN_LIMIT, PLAN_NAMES } from "./messages/plan";
import type { CustomerLimit } from "./plan";
import type { CustomerOption } from "./service";
import type { TaxIdCheck } from "./tax-id-status";
import { TaxIdCheckText } from "./tax-id-status-text";
import { REQUIRED_FIELDS, type FieldName, type FieldValues } from "./validation";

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
  const locale = useLocale();
  const label = useMessages(FIELD_LABELS);
  const t = useMessages(FORM_TEXT);
  return TEXT_FIELDS.map(({ name, type = "text", autoComplete }) => (
    <div key={name}>
      <label htmlFor={name}>
        {label(name)}
        {REQUIRED_FIELDS.includes(name) ? <span> {t("required")}</span> : null}
      </label>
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
          <TaxIdCheckText check={taxIdCheck} locale={locale} />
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

function LimitReached({ limit }: Readonly<{ limit: CustomerLimit }>) {
  const locale = useLocale();
  const names = translator(PLAN_NAMES, locale);
  const plan = Object.hasOwn(PLAN_NAMES.en, limit.plan) ? names(limit.plan as keyof (typeof PLAN_NAMES)["en"]) : limit.planLabel;
  return <p role="alert">{translator(PLAN_LIMIT, locale)("reached", { plan, limit: limit.limit })}</p>;
}

function FormActions({
  state,
  pending,
  submitLabel,
  onCancel,
}: Readonly<{ state: CustomerFormState; pending: boolean } & Pick<CustomerFormProps, "submitLabel" | "onCancel">>) {
  const t = useMessages(FORM_TEXT);
  return (
    <>
      {state?.limitReached ? <LimitReached limit={state.limitReached} /> : null}
      {state?.saved ? <output>{t("saved")}</output> : null}
      {state?.created ? <output>{t("added")}</output> : null}
      <div className="ib-form-actions">
        <GlassButton type="submit" variant="neutral" disabled={pending}>
          {submitLabel}
        </GlassButton>
        {Object.keys(state?.warnings ?? {}).length > 0 ? (
          <GlassButton type="submit" variant="glass" name="confirmDuplicate" value="1" disabled={pending}>
            {t("saveAnyway")}
          </GlassButton>
        ) : null}
        {onCancel ? (
          <GlassButton type="button" onClick={onCancel}>
            {t("cancel")}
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
