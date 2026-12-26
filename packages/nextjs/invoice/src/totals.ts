import type { LineItem, StoredLineItem } from "./line-items";

/** Subtotal, tax and total as integers in the invoice currency's minor units (cents, or yen for JPY). */
export interface InvoiceTotals {
  subtotal: number;
  tax: number;
  total: number;
}

/** ISO 4217 minor-unit digits; every currency not listed here has 2. */
const ZERO_DECIMAL_CURRENCIES = new Set(["JPY"]);

export function currencyDigits(currency: string): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
}

/** Hundredths of a decimal typed with at most 2 decimals; exact, since 2-decimal inputs round-trip. */
function hundredths(value: number): bigint {
  return BigInt(Math.round(value * 100));
}

/** `numerator / denominator` rounded half away from zero; both are non-negative here. */
export function divideRounded(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/**
 * Totals of an invoice, in integer minor units so no float error accumulates. Each line amount
 * (quantity × unit price) is rounded to the currency's precision; the subtotal is their sum; tax is
 * subtotal × rate rounded once; total is subtotal plus tax. A null rate means no tax.
 */
export function computeTotals(
  items: readonly StoredLineItem[],
  currency: string,
  taxRate: number | null,
): InvoiceTotals {
  const scale = 10n ** BigInt(currencyDigits(currency));
  let subtotal = 0n;
  for (const { quantity, unitPrice } of items) {
    subtotal += divideRounded(hundredths(quantity) * hundredths(unitPrice) * scale, 10000n);
  }
  const tax = divideRounded(subtotal * hundredths(taxRate ?? 0), 10000n);
  return { subtotal: Number(subtotal), tax: Number(tax), total: Number(subtotal + tax) };
}

/** The totals saved with an invoice, or those of its rows when it was saved before totals existed. */
export function storedTotals(doc: {
  totals?: InvoiceTotals;
  lineItems?: readonly StoredLineItem[];
  currency: string;
  taxRate: number | null;
}): InvoiceTotals {
  return doc.totals ?? computeTotals(doc.lineItems ?? [], doc.currency, doc.taxRate);
}

const AMOUNT = /^\d+(\.\d{1,2})?$/;

/** Totals of the editor's unsaved text: rows that are not valid amounts and an invalid rate count as nothing. */
export function previewTotals(rows: readonly LineItem[], currency: string, taxRate: string): InvoiceTotals {
  const items: StoredLineItem[] = [];
  for (const { quantity, unitPrice } of rows) {
    if (AMOUNT.test(quantity.trim()) && AMOUNT.test(unitPrice.trim())) {
      items.push({ description: "", quantity: Number(quantity.trim()), unitPrice: Number(unitPrice.trim()) });
    }
  }
  const rate = taxRate.trim();
  return computeTotals(items, currency, AMOUNT.test(rate) ? Number(rate) : null);
}

/**
 * An amount in minor units as text in the invoice currency, with that currency's own decimals.
 * `code` writes the currency code instead of its symbol, for text that mixes currencies.
 */
export function formatMoney(minorUnits: number | string, currency: string, display: "symbol" | "code" = "symbol"): string {
  const digits = currencyDigits(currency);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: display,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  // Integer text is formatted as an exact decimal, without passing through a number.
  }).format(typeof minorUnits === "string" ? (`${minorUnits}E-${digits}` as `${number}`) : minorUnits / 10 ** digits);
}

/**
 * A unit price, which is stored in major units, as text in the invoice currency. It keeps up to the
 * 2 decimals that can be typed, so a fraction of a zero-decimal currency is never rounded away.
 */
export function formatUnitPrice(unitPrice: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: currencyDigits(currency),
    maximumFractionDigits: 2,
  }).format(unitPrice);
}

/** The mark that goes before a unit price, such as "$"; currencies without a symbol give their code. */
export function currencySymbol(currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency })
    .formatToParts(0)
    .filter(({ type }) => type === "currency")
    .map(({ value }) => value)
    .join("");
}
