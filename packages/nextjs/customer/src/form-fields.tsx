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

interface FieldGroupProps {
  values: FieldValues;
  helpers: FieldHelpers;
}

function CurrencyField({ values, helpers }: Readonly<FieldGroupProps>) {
  const { describe, error } = helpers;
  return (
    <div>
      <label htmlFor="defaultCurrency">{LABELS.defaultCurrency}</label>
      <GlassSelect
        id="defaultCurrency"
        name="defaultCurrency"
        defaultValue={values.defaultCurrency}
        {...describe("defaultCurrency")}
      >
        {CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </GlassSelect>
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
      <label htmlFor="defaultLanguage">{LABELS.defaultLanguage}</label>
      <GlassSelect
        id="defaultLanguage"
        name="defaultLanguage"
        defaultValue={values.defaultLanguage}
        {...describe("defaultLanguage")}
      >
        <option value="">No default</option>
        {LANGUAGES.map((code) => (
          <option key={code} value={code}>
            {LANGUAGE_LABELS[code]}
          </option>
        ))}
      </GlassSelect>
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
      <label htmlFor="defaultReminderSchedule">{LABELS.defaultReminderSchedule}</label>
      <GlassSelect
        id="defaultReminderSchedule"
        name="defaultReminderSchedule"
        defaultValue={values.defaultReminderSchedule}
        {...describe("defaultReminderSchedule")}
      >
        <option value="">No default</option>
        {REMINDER_SCHEDULES.map((code) => (
          <option key={code} value={code}>
            {REMINDER_LABELS[code]}
          </option>
        ))}
      </GlassSelect>
      {error("defaultReminderSchedule")}
    </div>
  );
}
