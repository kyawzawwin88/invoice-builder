import { GlassInput, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import type { FieldHelpers } from "./form-helpers";
import { LANGUAGE_NAMES, REMINDER_NAMES } from "./messages/choices";
import { FIELD_LABELS } from "./messages/fields";
import { FORM_TEXT } from "./messages/form";
import { CURRENCIES, LANGUAGES, REMINDER_SCHEDULES, type FieldValues } from "./validation";

interface FieldGroupProps {
  values: FieldValues;
  helpers: FieldHelpers;
}

function CurrencyField({ values, helpers }: Readonly<FieldGroupProps>) {
  const { describe, error } = helpers;
  const label = useMessages(FIELD_LABELS);
  return (
    <div>
      <GlassSelect
        label={label("defaultCurrency")}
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
  const label = useMessages(FIELD_LABELS);
  return (
    <>
      <div>
        <label htmlFor="defaultPaymentTerms">{label("defaultPaymentTerms")}</label>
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
        <label htmlFor="defaultTaxRate">{label("defaultTaxRate")}</label>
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
  const label = useMessages(FIELD_LABELS);
  const t = useMessages(FORM_TEXT);
  const language = useMessages(LANGUAGE_NAMES);
  return (
    <div>
      <GlassSelect
        label={label("defaultLanguage")}
        options={[{ value: "", label: t("noDefault") }, ...LANGUAGES.map((code) => ({ value: code, label: language(code) }))]}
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
  const label = useMessages(FIELD_LABELS);
  const t = useMessages(FORM_TEXT);
  const schedule = useMessages(REMINDER_NAMES);
  return (
    <div>
      <GlassSelect
        label={label("defaultReminderSchedule")}
        options={[{ value: "", label: t("noDefault") }, ...REMINDER_SCHEDULES.map((code) => ({ value: code, label: schedule(code) }))]}
        id="defaultReminderSchedule"
        name="defaultReminderSchedule"
        defaultValue={values.defaultReminderSchedule}
        {...describe("defaultReminderSchedule")}
      />
      {error("defaultReminderSchedule")}
    </div>
  );
}
