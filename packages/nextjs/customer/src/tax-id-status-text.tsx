"use client";

import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { TAX_ID_TEXT } from "./messages/tax-id";
import type { TaxIdCheck } from "./tax-id-status";

function formatChecked(at: Date): string {
  return `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** The check outcome as text, with when it was last checked. */
export function TaxIdCheckText({ check }: Readonly<{ check: TaxIdCheck }>) {
  const t = useMessages(TAX_ID_TEXT);
  return (
    <span data-tax-id-status={check.status}>
      {t(check.status)}
      {check.checkedAt ? t("lastChecked", { at: formatChecked(check.checkedAt) }) : ""}
    </span>
  );
}
