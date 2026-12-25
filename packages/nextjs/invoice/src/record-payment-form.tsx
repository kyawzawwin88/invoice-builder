"use client";

import { GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { useActionState, useState, type InputHTMLAttributes } from "react";
import type { PaymentState } from "./payment-action";
import type { PaymentErrors, PaymentValues } from "./payment-rules";
import { currencySymbol, formatMoney } from "./totals";

const BLANK: PaymentValues = { amount: "", date: "", reference: "" };

const MESSAGES = {
  draft: "The payment was not recorded because the invoice has not been issued.",
  void: "The payment was not recorded because the invoice is void.",
  paid: "The payment was not recorded because the invoice is already paid.",
  duplicate: "This payment was already recorded, so it was not added again.",
  failed: "The payment could not be recorded. Reload the page and try again.",
};

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "style"> & {
  name: keyof PaymentValues;
  label: string;
  error?: string;
  start?: string;
};

function Field({ name, label, error, ...input }: Readonly<FieldProps>) {
  const id = `payment-${name}`;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <GlassInput
        {...input}
        id={id}
        name={name}
        {...(error && { "aria-invalid": true, "aria-describedby": `${id}-error` })}
      />
      {error ? (
        <p id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Notice({ state }: Readonly<{ state: PaymentState }>) {
  if (state && "recorded" in state) {
    return <p role="status">Payment recorded.</p>;
  }
  return state && "refused" in state ? <p role="alert">{MESSAGES[state.refused]}</p> : null;
}

interface RecordPaymentProps {
  action: (state: PaymentState, formData: FormData) => Promise<PaymentState>;
  /** What is still owed, in minor units; absent when the invoice takes no payment. */
  balanceDue?: number;
  currency: string;
}

/** Holds what was entered, so a refusal keeps it and only a recorded payment clears it. */
function usePaymentForm(action: RecordPaymentProps["action"]) {
  const [values, setValues] = useState(BLANK);
  const [state, formAction, pending] = useActionState<PaymentState, FormData>(async (previous, formData) => {
    const next = await action(previous, formData);
    if (next && "recorded" in next) {
      setValues(BLANK);
    }
    return next;
  }, undefined);
  const errors: PaymentErrors = state && "errors" in state ? state.errors : {};
  const bind = (name: keyof PaymentValues) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: ({ target }: { target: { value: string } }) => setValues((current) => ({ ...current, [name]: target.value })),
  });
  return { state, formAction, pending, bind };
}

/**
 * The detail page's payment step. Keep it mounted on every invoice: the outcome is still shown when
 * the refreshed page no longer takes payments.
 */
export function RecordPayment({ action, balanceDue, currency }: Readonly<RecordPaymentProps>) {
  const { state, formAction, pending, bind } = usePaymentForm(action);
  const open = balanceDue !== undefined;
  if (!open && !state) {
    return null;
  }
  return (
    <section className="ib-card ib-panel" aria-labelledby="record-payment">
      <div className="ib-panel__head">
        <h2 id="record-payment">Record payment</h2>
      </div>
      {open ? <p>Remaining balance: {formatMoney(balanceDue, currency)}</p> : null}
      <Notice state={state} />
      {open ? (
        <form action={formAction}>
          <Field {...bind("amount")} label="Amount" type="text" inputMode="decimal" autoComplete="off" start={currencySymbol(currency)} />
          <Field {...bind("date")} label="Payment date" type="date" />
          <Field {...bind("reference")} label="Reference" type="text" autoComplete="off" />
          <GlassButton type="submit" variant="glass" disabled={pending}>
            Record payment
          </GlassButton>
        </form>
      ) : null}
    </section>
  );
}
