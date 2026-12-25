import { TAX_ID_TEXT } from "./messages/tax-id";

/** `unverified` means the check could not run (service down, timeout, error); the customer is still saved. */
export const TAX_ID_STATUSES = ["valid", "invalid", "unverified", "not_checked"] as const;
export type TaxIdStatus = (typeof TAX_ID_STATUSES)[number];

export const TAX_ID_STATUS_LABELS: Record<TaxIdStatus, string> = TAX_ID_TEXT.en;

/** The saved outcome of a tax ID check. `checkedAt` is null only when the ID was never checked. */
export interface TaxIdCheck {
  status: TaxIdStatus;
  checkedAt: Date | null;
}

export const NOT_CHECKED: TaxIdCheck = { status: "not_checked", checkedAt: null };
