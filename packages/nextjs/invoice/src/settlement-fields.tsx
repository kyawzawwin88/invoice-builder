"use client";

import { GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useState, type InputHTMLAttributes } from "react";
import type { SettlementErrors, SettlementValues } from "./settlement";
import { CURRENCIES } from "./validation";

const OPTIONS = [{ value: "", label: "Same as invoice currency" }, ...CURRENCIES.map((code) => ({ value: code, label: code }))];

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "style"> & {
  name: keyof SettlementValues;
  label: string;
  hint?: string;
  error?: string;
};

function Field({ name, label, hint, error, ...input }: Readonly<FieldProps>) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <GlassInput
        {...input}
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {hint ? <p id={`${name}-hint`}>{hint}</p> : null}
      {error ? (
        <p id={`${name}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The settlement fields of the draft editor; nothing when the app does not capture them. */
export function useSettlementFields(initial: SettlementValues | undefined, currency: string, errors: SettlementErrors) {
  const [values, setValues] = useState(initial);
  if (!values) {
    return undefined;
  }
  const change = (name: keyof SettlementValues, value: string) => setValues({ ...values, [name]: value });
  const bind = (name: keyof SettlementValues) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: ({ target }: { target: { value: string } }) => change(name, target.value),
  });
  const error = errors.settlementCurrency;
  return (
    <>
      <div>
        <GlassSelect
          label="Settlement currency"
          options={OPTIONS}
          id="settlementCurrency"
          name="settlementCurrency"
          value={values.settlementCurrency}
          onValueChange={(value) => change("settlementCurrency", value)}
          {...(error && { "aria-invalid": true, "aria-describedby": "settlementCurrency-error" })}
        />
        {error ? (
          <p id="settlementCurrency-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <Field
        {...bind("exchangeRate")}
        label="Exchange rate"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        hint={`How many ${values.settlementCurrency || "units of the settlement currency"} 1 ${currency} buys`}
      />
      <Field {...bind("rateDate")} label="Rate date" type="date" />
    </>
  );
}
