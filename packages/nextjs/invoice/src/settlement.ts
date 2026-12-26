import type { ErrorMessage } from "./error-text";

/** The optional settlement part of a draft, as form text. */
export interface SettlementValues {
  settlementCurrency: string;
  exchangeRate: string;
  rateDate: string;
}

export type SettlementField = keyof SettlementValues;
export type SettlementErrors = Partial<Record<SettlementField, ErrorMessage>>;

/** As stored on an invoice. */
export interface Settlement {
  currency: string;
  /** Units of the settlement currency per unit of the invoice currency, as decimal text: never a float. */
  rate: string;
  /** The calendar day, `YYYY-MM-DD`. */
  rateDate: string;
}

export const EMPTY_SETTLEMENT: SettlementValues = { settlementCurrency: "", exchangeRate: "", rateDate: "" };

export function readSettlement(formData: FormData): SettlementValues {
  const text = (name: SettlementField) => String(formData.get(name) ?? "");
  return { settlementCurrency: text("settlementCurrency"), exchangeRate: text("exchangeRate"), rateDate: text("rateDate") };
}

export function settlementValuesOf(settlement?: Settlement): SettlementValues {
  return settlement
    ? { settlementCurrency: settlement.currency, exchangeRate: settlement.rate, rateDate: settlement.rateDate }
    : EMPTY_SETTLEMENT;
}
