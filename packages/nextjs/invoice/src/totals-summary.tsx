import { formatMoney, type InvoiceTotals } from "./totals";
import { TOTALS_MESSAGES } from "./messages/totals";
import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { ENGLISH } from "./error-text";

/** Subtotal, tax and total of an invoice, in its currency. */
export function TotalsSummary({ totals, currency, locale = ENGLISH }: Readonly<{ totals: InvoiceTotals; currency: string; locale?: Locale }>) {
  const t = translator(TOTALS_MESSAGES, locale);
  return (
    <dl aria-label={t("label")} className="ib-invoice-totals">
      <div className="ib-invoice-totals__row">
        <dt>{t("subtotal")}</dt>
        <dd>{formatMoney(totals.subtotal, currency)}</dd>
      </div>
      <div className="ib-invoice-totals__row">
        <dt>{t("tax")}</dt>
        <dd>{formatMoney(totals.tax, currency)}</dd>
      </div>
      <div className="ib-invoice-totals__row ib-invoice-totals__row--total">
        <dt>{t("total")}</dt>
        <dd>{formatMoney(totals.total, currency)}</dd>
      </div>
    </dl>
  );
}
