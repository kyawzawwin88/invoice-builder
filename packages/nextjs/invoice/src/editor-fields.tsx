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

/** Who is billing; optional on a draft. */
function SellerFields({ values, errors, onChange }: Readonly<EditorFieldsProps>) {
  return (
    <>
      <Row errors={errors} name="sellerName">
        <label htmlFor="sellerName">{LABELS.sellerName}</label>
        <GlassInput
          id="sellerName"
          name="sellerName"
          type="text"
          autoComplete="organization"
          value={values.sellerName}
          onChange={(event) => onChange("sellerName", event.target.value)}
          {...describe(errors, "sellerName")}
        />
      </Row>
      <Row errors={errors} name="sellerBillingAddress">
        <label htmlFor="sellerBillingAddress">{LABELS.sellerBillingAddress}</label>
        <GlassTextarea
          id="sellerBillingAddress"
          name="sellerBillingAddress"
          rows={4}
          value={values.sellerBillingAddress}
          onChange={(event) => onChange("sellerBillingAddress", event.target.value)}
          {...describe(errors, "sellerBillingAddress")}
        />
      </Row>
    </>
  );
}

/** Who the invoice is for, and where it goes. */
function CustomerFields({ values, errors, customers, onPick, onChange, onAddCustomer }: Readonly<EditorFieldsProps>) {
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

/** Currency, payment terms and tax rate. */
function TermsFields({ values, errors, onChange }: Readonly<EditorFieldsProps>) {
  return (
    <>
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

/** Language and reminder schedule. */
function DeliveryFields({ values, errors, onChange }: Readonly<EditorFieldsProps>) {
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
    </>
  );
}

type PanelProps = Readonly<{ id: string; title: string; className?: string; children: ReactNode }>;

function Panel({ id, title, className = "", children }: PanelProps) {
  return (
    <section className={`ib-card ib-panel ${className}`.trim()} aria-labelledby={id}>
      <div className="ib-panel__head">
        <h2 id={id}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

/** The seller, then the customer and the invoice's details side by side while they fit. */
export function EditorFields(props: Readonly<EditorFieldsProps>) {
  return (
    <div className="ib-invoice-form__top">
      <Panel id="invoice-seller-title" title="From" className="ib-invoice-form__seller">
        <div className="ib-field-grid">
          <SellerFields {...props} />
        </div>
      </Panel>
      <Panel id="invoice-customer-title" title="Bill to">
        <div className="ib-field-grid ib-field-grid--single">
          <CustomerFields {...props} />
        </div>
      </Panel>
      <Panel id="invoice-details-title" title="Invoice details">
        <div className="ib-field-grid">
          <TermsFields {...props} />
          <DeliveryFields {...props} />
        </div>
      </Panel>
    </div>
  );
}
