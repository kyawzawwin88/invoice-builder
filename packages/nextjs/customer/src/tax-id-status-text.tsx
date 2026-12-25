import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { TAX_ID_TEXT } from "./messages/tax-id";
import type { TaxIdCheck } from "./tax-id-status";

function formatChecked(at: Date): string {
  return `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** The check outcome as text, with when it was last checked. */
export function TaxIdCheckText({ check, locale }: Readonly<{ check: TaxIdCheck; locale: Required<Locale> }>) {
  const t = translator(TAX_ID_TEXT, locale);
  return (
    <span data-tax-id-status={check.status}>
      {t(check.status)}
      {check.checkedAt ? t("lastChecked", { at: formatChecked(check.checkedAt) }) : ""}
    </span>
  );
}
