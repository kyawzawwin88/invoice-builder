"use client";

import { GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useState, type InputHTMLAttributes } from "react";
import type { SettlementErrors, SettlementValues } from "./settlement";
import { CURRENCIES } from "./validation";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { SETTLEMENT_MESSAGES } from "./messages/fields";
import { useMessageText } from "./use-message-text";

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "style"> & {
  name: keyof SettlementValues;
  label: string;
  hint?: string;
  error?: string;
};

function Field({ name, label, hint, error, ...input }: Readonly<FieldProps>) {
  const say = useMessageText();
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
          {say(error)}
        </p>
      ) : null}
    </div>
  );
}

/** The settlement fields of the draft editor; nothing when the app does not capture them. */
export function useSettlementFields(initial: SettlementValues | undefined, currency: string, errors: SettlementErrors) {
  const [values, setValues] = useState(initial);
  const t = useMessages(SETTLEMENT_MESSAGES);
  const say = useMessageText();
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
  const options = [{ value: "", label: t("same") }, ...CURRENCIES.map((code) => ({ value: code, label: code }))];
  return (
    <>
      <div>
        <GlassSelect
          label={t("currency")}
          options={options}
          id="settlementCurrency"
          name="settlementCurrency"
          value={values.settlementCurrency}
          onValueChange={(value) => change("settlementCurrency", value)}
          {...(error && { "aria-invalid": true, "aria-describedby": "settlementCurrency-error" })}
        />
        {error ? (
          <p id="settlementCurrency-error" role="alert">
            {say(error)}
          </p>
        ) : null}
      </div>
      <Field
        {...bind("exchangeRate")}
        label={t("rate")}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        hint={t("hint", { unit: values.settlementCurrency || t("unit"), currency })}
      />
      <Field {...bind("rateDate")} label={t("rateDate")} type="date" />
    </>
  );
}
