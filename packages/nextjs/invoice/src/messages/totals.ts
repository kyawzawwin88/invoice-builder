import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** Subtotal, tax and total. */
export const TOTALS_MESSAGES = defineMessages(
  {
    label: "Invoice totals",
    convertedLabel: "Converted totals in {currency}",
    subtotal: "Subtotal",
    tax: "Tax",
    total: "Total",
  },
  {
    label: "ငွေတောင်းခံလွှာ စုစုပေါင်းများ",
    convertedLabel: "{currency} သို့ ပြောင်းထားသော စုစုပေါင်းများ",
    subtotal: "ကြားပေါင်း",
    tax: "အခွန်",
    total: "စုစုပေါင်း",
  },
);
