import { currencyDigits, formatMoney, type Money } from "@invoice-builder/nextjs-invoice/status";
import type { StatementContent } from "./open-invoices";
import type { StatementDoc } from "./store";

/**
 * The amounts of a stored statement. One stored before balances were separated by currency has one
 * currency, one balance and line amounts in major units; they are read as the values it shows.
 */
export function amountsOf(doc: StatementDoc): StatementContent {
  if (doc.balances) {
    return { balances: doc.balances, invoices: doc.invoices as StatementContent["invoices"] };
  }
  const currency = doc.currency as string;
  const minor = (amount: number) => Math.round(amount * 10 ** currencyDigits(currency));
  return {
    balances: [{ currency, amount: minor(doc.balance ?? 0) }],
    invoices: doc.invoices.map((line) => ({ ...line, currency, amount: minor(line.amount) })),
  };
}

/** Balances in words for plain text, by currency code: `USD 60.00 and JPY 5,000`. */
export function balancesText(balances: readonly Money[]): string {
  return balances.map(({ amount, currency }) => formatMoney(amount, currency, "code").replace(/\u00a0/g, " ")).join(" and ");
}
