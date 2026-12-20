/** `unverified` means the check could not run (service down, timeout, error); the customer is still saved. */
export const TAX_ID_STATUSES = ["valid", "invalid", "unverified", "not_checked"] as const;
export type TaxIdStatus = (typeof TAX_ID_STATUSES)[number];

export const TAX_ID_STATUS_LABELS: Record<TaxIdStatus, string> = {
  valid: "Valid",
  invalid: "Invalid",
  unverified: "Unverified (validation service unavailable)",
  not_checked: "Not checked",
};

/** The saved outcome of a tax ID check. `checkedAt` is null only when the ID was never checked. */
export interface TaxIdCheck {
  status: TaxIdStatus;
  checkedAt: Date | null;
}

export const NOT_CHECKED: TaxIdCheck = { status: "not_checked", checkedAt: null };

function formatChecked(at: Date): string {
  return `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** The check outcome as text, with when it was last checked. */
export function TaxIdCheckText({ check }: Readonly<{ check: TaxIdCheck }>) {
  return (
    <span data-tax-id-status={check.status}>
      {TAX_ID_STATUS_LABELS[check.status]}
      {check.checkedAt ? `, last checked ${formatChecked(check.checkedAt)}` : ""}
    </span>
  );
}
