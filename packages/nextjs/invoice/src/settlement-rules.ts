import { isFutureDay, parseDay } from "./payment-rules";
import type { Settlement, SettlementErrors, SettlementValues } from "./settlement";
import { CURRENCIES } from "./validation";

const RATE = /^\d{1,10}(\.\d{1,8})?$/;

function currencyError(currency: string, invoiceCurrency: string) {
  if (!currency) {
    return "Choose a settlement currency";
  }
  if (!(CURRENCIES as readonly string[]).includes(currency)) {
    return "Choose a settlement currency from the list";
  }
  return currency === invoiceCurrency ? "Choose a currency other than the invoice currency" : undefined;
}

function rateError(rate: string) {
  return RATE.test(rate) && /[1-9]/.test(rate)
    ? undefined
    : "Enter a rate greater than 0 with at most 10 digits before and 8 after the decimal point";
}

function dateError(text: string, now: Date) {
  const date = parseDay(text);
  if (!date) {
    return "Enter the rate date";
  }
  return isFutureDay(date, now) ? "The rate date cannot be in the future" : undefined;
}

/** `value` is null when all three are empty: the invoice is settled in its own currency. */
export type SettlementValidation = { ok: true; value: Settlement | null } | { ok: false; errors: SettlementErrors };

export function validateSettlement(raw: SettlementValues, invoiceCurrency: string, now: Date): SettlementValidation {
  const currency = raw.settlementCurrency.trim();
  const rate = raw.exchangeRate.trim();
  const rateDate = raw.rateDate.trim();
  if (!currency && !rate && !rateDate) {
    return { ok: true, value: null };
  }
  const found = {
    settlementCurrency: currencyError(currency, invoiceCurrency),
    exchangeRate: rateError(rate),
    rateDate: dateError(rateDate, now),
  };
  const errors: SettlementErrors = Object.fromEntries(Object.entries(found).filter(([, message]) => message));
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value: { currency, rate, rateDate } };
}
