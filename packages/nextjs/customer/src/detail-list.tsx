import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { LANGUAGE_NAMES, REMINDER_NAMES } from "./messages/choices";
import { DETAIL_TEXT } from "./messages/detail";
import { FIELD_LABELS } from "./messages/fields";
import type { TaxIdCheck } from "./tax-id-status";
import { TaxIdCheckText } from "./tax-id-status-text";
import type { FieldValues } from "./validation";

/** Saved codes were validated against these lists, so every lookup resolves. */
type LanguageCode = keyof (typeof LANGUAGE_NAMES)["en"];
type ReminderCode = keyof (typeof REMINDER_NAMES)["en"];

/** The invoice defaults saved on a customer. */
function InvoiceDefaultRows({ customer, locale }: Readonly<{ customer: FieldValues; locale: Required<Locale> }>) {
  const t = translator(DETAIL_TEXT, locale);
  const label = translator(FIELD_LABELS, locale);
  const language = translator(LANGUAGE_NAMES, locale);
  const schedule = translator(REMINDER_NAMES, locale);
  return (
    <>
      <div>
        <dt>{label("defaultCurrency")}</dt>
        <dd>{customer.defaultCurrency}</dd>
      </div>
      <div>
        <dt>{t("paymentTerms")}</dt>
        <dd>{t("paymentTermsDays", { days: customer.defaultPaymentTerms })}</dd>
      </div>
      {customer.defaultTaxRate ? (
        <div>
          <dt>{t("taxRate")}</dt>
          <dd>{customer.defaultTaxRate}%</dd>
        </div>
      ) : null}
      {customer.defaultLanguage ? (
        <div>
          <dt>{label("defaultLanguage")}</dt>
          <dd>{language(customer.defaultLanguage as LanguageCode)}</dd>
        </div>
      ) : null}
      {customer.defaultReminderSchedule ? (
        <div>
          <dt>{label("defaultReminderSchedule")}</dt>
          <dd>{schedule(customer.defaultReminderSchedule as ReminderCode)}</dd>
        </div>
      ) : null}
    </>
  );
}

/** The saved fields of a customer. */
export function DetailsList({
  customer,
  taxIdCheck,
  locale,
}: Readonly<{ customer: FieldValues; taxIdCheck: TaxIdCheck; locale: Required<Locale> }>) {
  const t = translator(DETAIL_TEXT, locale);
  const label = translator(FIELD_LABELS, locale);
  const address = [
    customer.line1,
    customer.line2,
    [customer.city, customer.region, customer.postalCode]
      .filter(Boolean)
      .join(" "),
    customer.country,
  ].filter(Boolean);
  return (
    <dl className="ib-details">
      <div>
        <dt>{label("billingEmail")}</dt>
        <dd>{customer.billingEmail}</dd>
      </div>
      <div>
        <dt>{t("billingAddress")}</dt>
        <dd>
          <span className="ib-address">{address.join("\n")}</span>
        </dd>
      </div>
      {customer.taxId ? (
        <div>
          <dt>{label("taxId")}</dt>
          <dd>{customer.taxId}</dd>
        </div>
      ) : null}
      {customer.taxId ? (
        <div>
          <dt>{t("taxIdValidation")}</dt>
          <dd>
            <TaxIdCheckText check={taxIdCheck} locale={locale} />
          </dd>
        </div>
      ) : null}
      <InvoiceDefaultRows customer={customer} locale={locale} />
    </dl>
  );
}
