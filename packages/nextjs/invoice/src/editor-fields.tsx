"use client";

import { GlassInput, GlassSelect, GlassTextarea } from "@invoice-builder/nextjs-app-shell";
import type { ReactNode } from "react";
import {
  CURRENCIES,
  LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  REMINDER_LABELS,
  REMINDER_SCHEDULES,
  type CustomerOption,
  type FieldErrors,
  type FieldName,
  type FieldValues,
} from "./validation";

export type FieldChange = (name: Exclude<FieldName, "customerId">, value: string) => void;

export interface EditorFieldsProps {
  values: FieldValues;
  errors: FieldErrors;
  customers: readonly CustomerOption[];
  onPick: (customerId: string) => void;
  onChange: FieldChange;
  onAddCustomer: () => void;
}

const NOT_SET = { value: "", label: "Not set" };

function customerOptions(customers: readonly CustomerOption[]) {
  return [
    { value: "", label: "Select a customer" },
    ...customers.map(({ id, name, archived }) => ({ value: id, label: archived ? `${name} (archived)` : name })),
  ];
}

function describe(errors: FieldErrors, name: FieldName) {
  return errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};
}

function FieldError({ errors, name }: Readonly<{ errors: FieldErrors; name: FieldName }>) {
  return errors[name] ? (
    <p id={`${name}-error`} role="alert">
      {errors[name]}
    </p>
  ) : null;
}

function Row({ errors, name, children }: Readonly<{ errors: FieldErrors; name: FieldName; children: ReactNode }>) {
  return (
    <div>
      {children}
      <FieldError errors={errors} name={name} />
    </div>
  );
}

/** Customer, currency, payment terms and tax rate. */
function TermsFields({ values, errors, customers, onPick, onChange, onAddCustomer }: Readonly<EditorFieldsProps>) {
  return (
    <>
      <Row errors={errors} name="customerId">
        <GlassSelect
          label={LABELS.customerId}
          options={customerOptions(customers)}
          id="customerId"
          name="customerId"
          value={values.customerId}
          onValueChange={onPick}
          {...describe(errors, "customerId")}
        />
        <button type="button" className="ib-text-button" onClick={onAddCustomer}>
          Add new customer
        </button>
      </Row>
      <Row errors={errors} name="currency">
        <GlassSelect
          label={LABELS.currency}
          options={CURRENCIES.map((code) => ({ value: code, label: code }))}
          id="currency"
          name="currency"
          value={values.currency}
          onValueChange={(value) => onChange("currency", value)}
          {...describe(errors, "currency")}
        />
      </Row>
      <Row errors={errors} name="paymentTerms">
        <label htmlFor="paymentTerms">{LABELS.paymentTerms}</label>
        <GlassInput
          id="paymentTerms"
          name="paymentTerms"
          type="text"
          inputMode="numeric"
          value={values.paymentTerms}
          onChange={(event) => onChange("paymentTerms", event.target.value)}
          {...describe(errors, "paymentTerms")}
        />
      </Row>
      <Row errors={errors} name="taxRate">
        <label htmlFor="taxRate">{LABELS.taxRate}</label>
        <GlassInput
          id="taxRate"
          name="taxRate"
          type="text"
          inputMode="decimal"
          value={values.taxRate}
          onChange={(event) => onChange("taxRate", event.target.value)}
          {...describe(errors, "taxRate")}
        />
      </Row>
    </>
  );
}

/** Language, reminder schedule and billing address. */
function DetailFields({ values, errors, onChange }: Readonly<EditorFieldsProps>) {
  return (
    <>
      <Row errors={errors} name="language">
        <GlassSelect
          label={LABELS.language}
          options={[NOT_SET, ...LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_LABELS[code] }))]}
          id="language"
          name="language"
          value={values.language}
          onValueChange={(value) => onChange("language", value)}
          {...describe(errors, "language")}
        />
      </Row>
      <Row errors={errors} name="reminderSchedule">
        <GlassSelect
          label={LABELS.reminderSchedule}
          options={[NOT_SET, ...REMINDER_SCHEDULES.map((code) => ({ value: code, label: REMINDER_LABELS[code] }))]}
          id="reminderSchedule"
          name="reminderSchedule"
          value={values.reminderSchedule}
          onValueChange={(value) => onChange("reminderSchedule", value)}
          {...describe(errors, "reminderSchedule")}
        />
      </Row>
      <Row errors={errors} name="billingAddress">
        <label htmlFor="billingAddress">{LABELS.billingAddress}</label>
        <GlassTextarea
          id="billingAddress"
          name="billingAddress"
          rows={4}
          value={values.billingAddress}
          onChange={(event) => onChange("billingAddress", event.target.value)}
          {...describe(errors, "billingAddress")}
        />
      </Row>
    </>
  );
}

export function EditorFields(props: Readonly<EditorFieldsProps>) {
  return (
    <>
      <TermsFields {...props} />
      <DetailFields {...props} />
    </>
  );
}
