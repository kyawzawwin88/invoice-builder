"use client";

import {
  GlassButton,
  GlassDrawer,
  GlassInput,
  GlassSelect,
  GlassTextarea,
} from "@invoice-builder/nextjs-app-shell";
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
  customers: CustomerOption[];
  submitLabel: string;
  /** Renders the add-customer form; it calls `onAdded` with each customer it creates. */
  renderAddCustomer: (onAdded: (customer: CustomerOption) => void) => ReactNode;
}

/**
 * Draft-invoice editor. Field values live in client state, so adding a customer in place never
 * resets them; picking or adding a customer copies that customer's defaults onto the invoice.
 */
export function InvoiceEditor({
  action,
  initial,
  customers: initialCustomers,
  submitLabel,
  renderAddCustomer,
}: Readonly<InvoiceEditorProps>) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [values, setValues] = useState(initial);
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

  const closeDrawer = useCallback(() => setAdding(false), []);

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
          <label htmlFor="customerId">{LABELS.customerId}</label>
          <GlassSelect
            id="customerId"
            name="customerId"
            value={values.customerId}
            onChange={(event) => pick(event.target.value)}
            {...describe("customerId")}
          >
            <option value="">Select a customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.archived ? `${customer.name} (archived)` : customer.name}
              </option>
            ))}
          </GlassSelect>
          {error("customerId")}
        </div>
        <div>
          <label htmlFor="currency">{LABELS.currency}</label>
          <GlassSelect
            id="currency"
            name="currency"
            value={values.currency}
            onChange={(event) => change("currency", event.target.value)}
            {...describe("currency")}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </GlassSelect>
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
          <label htmlFor="language">{LABELS.language}</label>
          <GlassSelect
            id="language"
            name="language"
            value={values.language}
            onChange={(event) => change("language", event.target.value)}
            {...describe("language")}
          >
            <option value="">Not set</option>
            {LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_LABELS[code]}
              </option>
            ))}
          </GlassSelect>
          {error("language")}
        </div>
        <div>
          <label htmlFor="reminderSchedule">{LABELS.reminderSchedule}</label>
          <GlassSelect
            id="reminderSchedule"
            name="reminderSchedule"
            value={values.reminderSchedule}
            onChange={(event) => change("reminderSchedule", event.target.value)}
            {...describe("reminderSchedule")}
          >
            <option value="">Not set</option>
            {REMINDER_SCHEDULES.map((code) => (
              <option key={code} value={code}>
                {REMINDER_LABELS[code]}
              </option>
            ))}
          </GlassSelect>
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
      <GlassDrawer open={adding} onClose={closeDrawer} title="New customer">
        {renderAddCustomer(added)}
      </GlassDrawer>
    </>
  );
}
