import { GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import type { FieldHelpers } from "./form-helpers";
import {
  CURRENCIES,
  LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  REMINDER_LABELS,
  REMINDER_SCHEDULES,
  type FieldValues,
} from "./validation";

const NO_DEFAULT = { value: "", label: "No default" };

interface FieldGroupProps {
  values: FieldValues;
  helpers: FieldHelpers;
}

function CurrencyField({ values, helpers }: Readonly<FieldGroupProps>) {
  const { describe, error } = helpers;
  return (
    <div>
      <GlassSelect
        label={LABELS.defaultCurrency}
        options={CURRENCIES.map((code) => ({ value: code, label: code }))}
        id="defaultCurrency"
        name="defaultCurrency"
        defaultValue={values.defaultCurrency}
        {...describe("defaultCurrency")}
      />
      {error("defaultCurrency")}
    </div>
  );
}

function TermsAndTaxFields({ values, helpers }: Readonly<FieldGroupProps>) {
  const { describe, error } = helpers;
  return (
    <>
      <div>
        <label htmlFor="defaultPaymentTerms">{LABELS.defaultPaymentTerms}</label>
        <GlassInput
          id="defaultPaymentTerms"
          name="defaultPaymentTerms"
          type="text"
          inputMode="numeric"
          defaultValue={values.defaultPaymentTerms}
          {...describe("defaultPaymentTerms")}
        />
        {error("defaultPaymentTerms")}
      </div>
      <div>
        <label htmlFor="defaultTaxRate">{LABELS.defaultTaxRate}</label>
        <GlassInput
          id="defaultTaxRate"
          name="defaultTaxRate"
          type="text"
          inputMode="decimal"
          defaultValue={values.defaultTaxRate}
          {...describe("defaultTaxRate")}
        />
        {error("defaultTaxRate")}
      </div>
    </>
  );
}

function LanguageField({ values, helpers }: Readonly<FieldGroupProps>) {
  const { describe, error } = helpers;
  return (
    <div>
      <GlassSelect
        label={LABELS.defaultLanguage}
        options={[NO_DEFAULT, ...LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_LABELS[code] }))]}
        id="defaultLanguage"
        name="defaultLanguage"
        defaultValue={values.defaultLanguage}
        {...describe("defaultLanguage")}
      />
      {error("defaultLanguage")}
    </div>
  );
}

/** The invoice defaults: currency, payment terms, tax rate and language. */
export function InvoiceDefaultsFields(props: Readonly<FieldGroupProps>) {
  return (
    <>
      <CurrencyField {...props} />
      <TermsAndTaxFields {...props} />
      <LanguageField {...props} />
    </>
  );
}

/** The payment reminder schedule default. */
export function ReminderScheduleField({ values, helpers }: Readonly<FieldGroupProps>) {
  const { describe, error } = helpers;
  return (
    <div>
      <GlassSelect
        label={LABELS.defaultReminderSchedule}
        options={[NO_DEFAULT, ...REMINDER_SCHEDULES.map((code) => ({ value: code, label: REMINDER_LABELS[code] }))]}
        id="defaultReminderSchedule"
        name="defaultReminderSchedule"
        defaultValue={values.defaultReminderSchedule}
        {...describe("defaultReminderSchedule")}
      />
      {error("defaultReminderSchedule")}
    </div>
  );
}
