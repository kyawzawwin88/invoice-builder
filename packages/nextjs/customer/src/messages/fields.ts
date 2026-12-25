import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The customer field names. The English ones are also the CSV headers. */
export const FIELD_LABELS = defineMessages(
  {
    name: "Name",
    billingEmail: "Billing email",
    line1: "Address line 1",
    line2: "Address line 2",
    city: "City",
    region: "State or region",
    postalCode: "Postal code",
    country: "Country",
    taxId: "Tax ID",
    defaultCurrency: "Default currency",
    defaultPaymentTerms: "Default payment terms (days net)",
    defaultTaxRate: "Default tax rate (%)",
    defaultLanguage: "Default language",
    defaultReminderSchedule: "Default reminder schedule",
  },
  {
    name: "အမည်",
    billingEmail: "ငွေတောင်းခံရန် အီးမေးလ်",
    line1: "လိပ်စာ စာကြောင်း ၁",
    line2: "လိပ်စာ စာကြောင်း ၂",
    city: "မြို့",
    region: "ပြည်နယ် သို့မဟုတ် ဒေသ",
    postalCode: "စာတိုက်သင်္ကေတ",
    country: "နိုင်ငံ",
    taxId: "အခွန်မှတ်ပုံတင်အမှတ်",
    defaultCurrency: "မူလ ငွေကြေးအမျိုးအစား",
    defaultPaymentTerms: "မူလ ငွေပေးချေရန် သတ်မှတ်ရက် (ရက်ပေါင်း)",
    defaultTaxRate: "မူလ အခွန်နှုန်း (%)",
    defaultLanguage: "မူလ ဘာသာစကား",
    defaultReminderSchedule: "မူလ သတိပေးချက် အချိန်ဇယား",
  },
);
