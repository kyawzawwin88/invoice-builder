import { isFutureDay, parseDay } from "./payment-rules";
import type { Settlement, SettlementErrors, SettlementValues } from "./settlement";
import { CURRENCIES } from "./validation";
import type { ErrorMessage } from "./error-text";

const RATE = /^\d{1,10}(\.\d{1,8})?$/;

function currencyError(currency: string, invoiceCurrency: string): ErrorMessage | undefined {
  if (!currency) {
    return "chooseSettlement";
  }
  if (!(CURRENCIES as readonly string[]).includes(currency)) {
    return "settlementFromList";
  }
  return currency === invoiceCurrency ? "settlementOther" : undefined;
}

function rateError(rate: string): ErrorMessage | undefined {
  return RATE.test(rate) && /[1-9]/.test(rate)
    ? undefined
    : "rate";
}

function dateError(text: string, now: Date): ErrorMessage | undefined {
  const date = parseDay(text);
  if (!date) {
    return "rateDateRequired";
  }
  return isFutureDay(date, now) ? "rateDateFuture" : undefined;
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
