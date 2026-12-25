import type { Settlement } from "./settlement";
import { currencyDigits, divideRounded, type InvoiceTotals } from "./totals";

/** Totals in the settlement currency's minor units, as integer text so that no size loses precision. */
export type ConvertedTotals = Record<keyof InvoiceTotals, string>;

/** A settlement with its amounts; absent on invoices issued before amounts were frozen. */
export interface ConvertedSettlement extends Settlement {
  totals?: ConvertedTotals;
}

const RATE_DECIMALS = 8;

/** A validated rate as an integer count of 10^-8. */
function scaledRate(rate: string): bigint {
  const [whole, fraction = ""] = rate.split(".");
  return BigInt(whole + fraction.padEnd(RATE_DECIMALS, "0"));
}

/**
 * The settlement with the totals converted into its currency. Subtotal and total are each converted
 * once, rounding half away from zero; tax is their difference, so the three add up.
 */
export function convertSettlement(settlement: Settlement, currency: string, totals: InvoiceTotals): ConvertedSettlement {
  const multiplier = scaledRate(settlement.rate) * 10n ** BigInt(currencyDigits(settlement.currency));
  const divisor = 10n ** BigInt(RATE_DECIMALS + currencyDigits(currency));
  const convert = (minorUnits: number) => divideRounded(BigInt(minorUnits) * multiplier, divisor);
  const subtotal = convert(totals.subtotal);
  const total = convert(totals.total);
  return { ...settlement, totals: { subtotal: String(subtotal), tax: String(total - subtotal), total: String(total) } };
}
