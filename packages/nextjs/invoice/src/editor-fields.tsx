"use client";

import { GlassInput, GlassSelect, GlassTextarea } from "@invoice-builder/nextjs-app-shell";
import { Fragment, type ReactNode } from "react";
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

/** The customer select and its "Add new customer" button. */
export interface CustomerPicker {
  customers: readonly CustomerOption[];
  onPick: (customerId: string) => void;
  onAddCustomer: () => void;
}

export interface EditorFieldsProps {
  values: FieldValues;
  errors: FieldErrors;
  onChange: FieldChange;
  /** Absent when the page already fixes the customer. */
  picker?: CustomerPicker;
  /** Put before every element id, so the fields can share a page with other forms. */
  idPrefix?: string;
  /** Fields that go right after the currency. */
  afterCurrency?: ReactNode;
}

const NOT_SET = { value: "", label: "Not set" };

function customerOptions(customers: readonly CustomerOption[]) {
  return [
    { value: "", label: "Select a customer" },
    ...customers.map(({ id, name, archived }) => ({ value: id, label: archived ? `${name} (archived)` : name })),
  ];
}

function describe({ errors, idPrefix = "" }: EditorFieldsProps, name: FieldName) {
  return errors[name] ? { "aria-invalid": true, "aria-describedby": `${idPrefix}${name}-error` } : {};
}

type RowProps = Readonly<{ errors: FieldErrors; idPrefix?: string; name: FieldName; children: ReactNode }>;

function Row({ errors, idPrefix = "", name, children }: RowProps) {
  return (
    <div>
      {children}
      {errors[name] ? (
        <p id={`${idPrefix}${name}-error`} role="alert">
          {errors[name]}
        </p>
      ) : null}
    </div>
  );
}

/** Who is billing; optional on a draft. */
function SellerFields(props: Readonly<EditorFieldsProps>) {
  const { values, errors, onChange, idPrefix = "" } = props;
  return (
    <>
      <Row errors={errors} idPrefix={idPrefix} name="sellerName">
        <label htmlFor={`${idPrefix}sellerName`}>{LABELS.sellerName}</label>
        <GlassInput
          id={`${idPrefix}sellerName`}
          name="sellerName"
          type="text"
          autoComplete="organization"
          value={values.sellerName}
          onChange={(event) => onChange("sellerName", event.target.value)}
          {...describe(props, "sellerName")}
        />
      </Row>
      <Row errors={errors} idPrefix={idPrefix} name="sellerBillingAddress">
        <label htmlFor={`${idPrefix}sellerBillingAddress`}>{LABELS.sellerBillingAddress}</label>
        <GlassTextarea
          id={`${idPrefix}sellerBillingAddress`}
          name="sellerBillingAddress"
          rows={4}
          value={values.sellerBillingAddress}
          onChange={(event) => onChange("sellerBillingAddress", event.target.value)}
          {...describe(props, "sellerBillingAddress")}
        />
      </Row>
    </>
  );
}

/** Who the invoice is for, and where it goes. */
function CustomerFields(props: Readonly<EditorFieldsProps>) {
  const { values, errors, onChange, picker, idPrefix = "" } = props;
  return (
    <>
      {picker ? (
        <Row errors={errors} idPrefix={idPrefix} name="customerId">
          <GlassSelect
            label={LABELS.customerId}
            options={customerOptions(picker.customers)}
            id={`${idPrefix}customerId`}
            name="customerId"
            value={values.customerId}
            onValueChange={picker.onPick}
            {...describe(props, "customerId")}
          />
          <button type="button" className="ib-text-button" onClick={picker.onAddCustomer}>
            Add new customer
          </button>
        </Row>
      ) : null}
      <Row errors={errors} idPrefix={idPrefix} name="billingAddress">
        <label htmlFor={`${idPrefix}billingAddress`}>{LABELS.billingAddress}</label>
        <GlassTextarea
          id={`${idPrefix}billingAddress`}
          name="billingAddress"
          rows={4}
          value={values.billingAddress}
          onChange={(event) => onChange("billingAddress", event.target.value)}
          {...describe(props, "billingAddress")}
        />
      </Row>
    </>
  );
}

/** Currency, payment terms and tax rate. */
function TermsFields(props: Readonly<EditorFieldsProps>) {
  const { values, errors, onChange, idPrefix = "", afterCurrency } = props;
  const currency = (
    <Row key="currency" errors={errors} idPrefix={idPrefix} name="currency">
      <GlassSelect
        label={LABELS.currency}
        options={CURRENCIES.map((code) => ({ value: code, label: code }))}
        id={`${idPrefix}currency`}
        name="currency"
        value={values.currency}
        onValueChange={(value) => onChange("currency", value)}
        {...describe(props, "currency")}
      />
    </Row>
  );
  return (
    <>
      {/* One child slot either way, so the generated ids of the later fields never move. */}
      {afterCurrency ? [currency, <Fragment key="after">{afterCurrency}</Fragment>] : currency}
      <Row errors={errors} idPrefix={idPrefix} name="paymentTerms">
        <label htmlFor={`${idPrefix}paymentTerms`}>{LABELS.paymentTerms}</label>
        <GlassInput
          id={`${idPrefix}paymentTerms`}
          name="paymentTerms"
          type="text"
          inputMode="numeric"
          value={values.paymentTerms}
          onChange={(event) => onChange("paymentTerms", event.target.value)}
          {...describe(props, "paymentTerms")}
        />
      </Row>
      <Row errors={errors} idPrefix={idPrefix} name="taxRate">
        <label htmlFor={`${idPrefix}taxRate`}>{LABELS.taxRate}</label>
        <GlassInput
          id={`${idPrefix}taxRate`}
          name="taxRate"
          type="text"
          inputMode="decimal"
          value={values.taxRate}
          onChange={(event) => onChange("taxRate", event.target.value)}
          {...describe(props, "taxRate")}
        />
      </Row>
    </>
  );
}

/** Language and reminder schedule. */
function DeliveryFields(props: Readonly<EditorFieldsProps>) {
  const { values, errors, onChange, idPrefix = "" } = props;
  return (
    <>
      <Row errors={errors} idPrefix={idPrefix} name="language">
        <GlassSelect
          label={LABELS.language}
          options={[NOT_SET, ...LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_LABELS[code] }))]}
          id={`${idPrefix}language`}
          name="language"
          value={values.language}
          onValueChange={(value) => onChange("language", value)}
          {...describe(props, "language")}
        />
      </Row>
      <Row errors={errors} idPrefix={idPrefix} name="reminderSchedule">
        <GlassSelect
          label={LABELS.reminderSchedule}
          options={[NOT_SET, ...REMINDER_SCHEDULES.map((code) => ({ value: code, label: REMINDER_LABELS[code] }))]}
          id={`${idPrefix}reminderSchedule`}
          name="reminderSchedule"
          value={values.reminderSchedule}
          onValueChange={(value) => onChange("reminderSchedule", value)}
          {...describe(props, "reminderSchedule")}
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
  const { idPrefix = "" } = props;
  return (
    <div className="ib-invoice-form__top">
      <Panel id={`${idPrefix}invoice-seller-title`} title="From" className="ib-invoice-form__seller">
        <div className="ib-field-grid">
          <SellerFields {...props} />
        </div>
      </Panel>
      <Panel id={`${idPrefix}invoice-customer-title`} title="Bill to">
        <div className="ib-field-grid ib-field-grid--single">
          <CustomerFields {...props} />
        </div>
      </Panel>
      <Panel id={`${idPrefix}invoice-details-title`} title="Invoice details">
        <div className="ib-field-grid">
          <TermsFields {...props} />
          <DeliveryFields {...props} />
        </div>
      </Panel>
    </div>
  );
}
