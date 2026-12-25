import type { ConvertedTotals } from "./conversion";
import { formatMoney, type InvoiceTotals } from "./totals";
import { TOTALS_MESSAGES } from "./messages/totals";
import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";

interface TotalsProps {
  totals: InvoiceTotals | ConvertedTotals;
  currency: string;
  locale: Required<Locale>;
  /** The totals are these, converted into `currency`: named so, and written with the currency code. */
  converted?: boolean;
}

/** Subtotal, tax and total of an invoice, in one currency. */
export function TotalsSummary({ totals, currency, locale, converted }: Readonly<TotalsProps>) {
  const t = translator(TOTALS_MESSAGES, locale);
  const money = (amount: number | string) => formatMoney(amount, currency, converted ? "code" : "symbol");
  return (
    <dl aria-label={converted ? t("convertedLabel", { currency }) : t("label")} className="ib-invoice-totals">
      <div className="ib-invoice-totals__row">
        <dt>{t("subtotal")}</dt>
        <dd>{money(totals.subtotal)}</dd>
      </div>
      <div className="ib-invoice-totals__row">
        <dt>{t("tax")}</dt>
        <dd>{money(totals.tax)}</dd>
      </div>
      <div className="ib-invoice-totals__row ib-invoice-totals__row--total">
        <dt>{t("total")}</dt>
        <dd>{money(totals.total)}</dd>
      </div>
    </dl>
  );
}
