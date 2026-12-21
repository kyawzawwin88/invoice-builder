"use client";

import {
  GlassButton,
  GlassDrawer,
  GlassInput,
  GlassSelect,
  GlassTextarea,
} from "@invoice-builder/nextjs-app-shell";
import { LineItemsEditor } from "./line-items-editor";
import type { LineItem } from "./line-items";
import { useActionState, useCallback, useState, type ReactNode } from "react";
import {
  CURRENCIES,
  LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  REMINDER_LABELS,
  REMINDER_SCHEDULES,
  type CustomerOption,
  type FieldName,
  type FieldValues,
  type InvoiceFormState,
} from "./validation";

interface InvoiceEditorProps {
  action: (state: InvoiceFormState, formData: FormData) => Promise<InvoiceFormState>;
  initial: FieldValues;
  /** Rows of the stored draft; omitted for drafts saved before line items existed. */
  initialLineItems?: LineItem[];
  customers: CustomerOption[];
  submitLabel: string;
  /** Renders the add-customer form; it calls `onAdded` with each customer it creates. */
  renderAddCustomer: (onAdded: (customer: CustomerOption) => void) => ReactNode;
}

const NOT_SET = { value: "", label: "Not set" };

function customerOptions(customers: readonly CustomerOption[]) {
  return [
    { value: "", label: "Select a customer" },
    ...customers.map(({ id, name, archived }) => ({ value: id, label: archived ? `${name} (archived)` : name })),
  ];
}

/**
 * Draft-invoice editor. Field values live in client state, so adding a customer in place never
 * resets them; picking or adding a customer copies that customer's defaults onto the invoice.
 */
export function InvoiceEditor({
  action,
  initial,
  initialLineItems = [],
  customers: initialCustomers,
  submitLabel,
  renderAddCustomer,
}: Readonly<InvoiceEditorProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [values, setValues] = useState(initial);
  const [lineItems, setLineItems] = useState(initialLineItems);
  const [customers, setCustomers] = useState(initialCustomers);
  const [adding, setAdding] = useState(false);
  const errors = state?.errors ?? {};

  const select = useCallback((customer: CustomerOption) => {
    setValues({
      customerId: customer.id,
      currency: customer.currency,
      paymentTerms: customer.paymentTerms,
      billingAddress: customer.billingAddress,
      taxRate: customer.taxRate,
      language: customer.language,
      reminderSchedule: customer.reminderSchedule,
    });
  }, []);


  const added = useCallback(
    (customer: CustomerOption) => {
      setCustomers((current) =>
        current.some((c) => c.id === customer.id) ? current : [...current, customer],
      );
      select(customer);
      setAdding(false);
    },
    [select],
  );

  function pick(id: string) {
    const customer = customers.find((c) => c.id === id);
    if (customer) {
      select(customer);
    } else {
      setValues((current) => ({ ...current, customerId: "" }));
    }
  }

  function describe(name: FieldName) {
    return errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};
  }

  function error(name: FieldName) {
    return errors[name] ? (
      <p id={`${name}-error`} role="alert">
        {errors[name]}
      </p>
    ) : null;
  }

  function change(name: Exclude<FieldName, "customerId">, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  return (
    <>
      <form action={formAction} noValidate>
        <div>
          <GlassSelect
            label={LABELS.customerId}
            options={customerOptions(customers)}
            id="customerId"
            name="customerId"
            value={values.customerId}
            onValueChange={pick}
            {...describe("customerId")}
          />
          {error("customerId")}
        </div>
        <div>
          <GlassSelect
            label={LABELS.currency}
            options={CURRENCIES.map((code) => ({ value: code, label: code }))}
            id="currency"
            name="currency"
            value={values.currency}
            onValueChange={(value) => change("currency", value)}
            {...describe("currency")}
          />
          {error("currency")}
        </div>
        <div>
          <label htmlFor="paymentTerms">{LABELS.paymentTerms}</label>
          <GlassInput
            id="paymentTerms"
            name="paymentTerms"
            type="text"
            inputMode="numeric"
            value={values.paymentTerms}
            onChange={(event) => change("paymentTerms", event.target.value)}
            {...describe("paymentTerms")}
          />
          {error("paymentTerms")}
        </div>
        <div>
          <label htmlFor="taxRate">{LABELS.taxRate}</label>
          <GlassInput
            id="taxRate"
            name="taxRate"
            type="text"
            inputMode="decimal"
            value={values.taxRate}
            onChange={(event) => change("taxRate", event.target.value)}
            {...describe("taxRate")}
          />
          {error("taxRate")}
        </div>
        <div>
          <GlassSelect
            label={LABELS.language}
            options={[NOT_SET, ...LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_LABELS[code] }))]}
            id="language"
            name="language"
            value={values.language}
            onValueChange={(value) => change("language", value)}
            {...describe("language")}
          />
          {error("language")}
        </div>
        <div>
          <GlassSelect
            label={LABELS.reminderSchedule}
            options={[NOT_SET, ...REMINDER_SCHEDULES.map((code) => ({ value: code, label: REMINDER_LABELS[code] }))]}
            id="reminderSchedule"
            name="reminderSchedule"
            value={values.reminderSchedule}
            onValueChange={(value) => change("reminderSchedule", value)}
            {...describe("reminderSchedule")}
          />
          {error("reminderSchedule")}
        </div>
        <div>
          <label htmlFor="billingAddress">{LABELS.billingAddress}</label>
          <GlassTextarea
            id="billingAddress"
            name="billingAddress"
            rows={4}
            value={values.billingAddress}
            onChange={(event) => change("billingAddress", event.target.value)}
            {...describe("billingAddress")}
          />
          {error("billingAddress")}
        </div>
        <LineItemsEditor items={lineItems} onChange={setLineItems} />
        {state?.saved ? <output>Invoice saved</output> : null}
        <GlassButton type="submit" disabled={pending}>
          {submitLabel}
        </GlassButton>
      </form>
      <section aria-labelledby="add-customer-heading">
        <h2 id="add-customer-heading">New customer</h2>
        <GlassButton type="button" onClick={() => setAdding(true)}>
          Add new customer
        </GlassButton>
      </section>
      <GlassDrawer open={adding} onClose={() => setAdding(false)} title="New customer">
        {renderAddCustomer(added)}
      </GlassDrawer>
    </>
  );
}
