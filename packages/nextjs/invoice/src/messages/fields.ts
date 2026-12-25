import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The invoice fields of the draft editor. */
export const FIELD_MESSAGES = defineMessages(
  {
    sellerName: "Seller name",
    sellerBillingAddress: "Seller billing address",
    customerId: "{Term}",
    currency: "Currency",
    paymentTerms: "Payment terms (days net)",
    billingAddress: "Billing address",
    taxRate: "Tax rate (%)",
    language: "Language",
    reminderSchedule: "Reminder schedule",
    notSet: "Not set",
    select: "Select a {term}",
    archived: "{name} (archived)",
    addCustomer: "Add new {term}",
    from: "From",
    billTo: "Bill to",
    details: "Invoice details",
  },
  {
    sellerName: "ရောင်းသူအမည်",
    sellerBillingAddress: "ရောင်းသူ၏ ငွေတောင်းခံလိပ်စာ",
    customerId: "{Term}",
    currency: "ငွေကြေး",
    paymentTerms: "ငွေပေးချေရန် သတ်မှတ်ရက် (ရက်ပေါင်း)",
    billingAddress: "ငွေတောင်းခံလိပ်စာ",
    taxRate: "အခွန်နှုန်း (%)",
    language: "ဘာသာစကား",
    reminderSchedule: "သတိပေးချက် အချိန်ဇယား",
    notSet: "မသတ်မှတ်ရသေး",
    select: "{term} ကို ရွေးပါ",
    archived: "{name} (သိမ်းဆည်းထားသည်)",
    addCustomer: "{term} အသစ် ထည့်ရန်",
    from: "ပေးပို့သူ",
    billTo: "ငွေတောင်းခံရန်",
    details: "ငွေတောင်းခံလွှာ အသေးစိတ်",
  },
);

/** Invoice language and reminder schedule choices, keyed by their codes. */
export const OPTION_MESSAGES = defineMessages(
  {
    en: "English",
    none: "No reminders",
    "on-due": "On the due date",
    "after-3": "3 days after due",
    "after-7": "7 days after due",
    "after-14": "14 days after due",
  },
  {
    en: "အင်္ဂလိပ်",
    none: "သတိပေးချက် မရှိ",
    "on-due": "ပေးချေရမည့်ရက်တွင်",
    "after-3": "ရက်လွန်ပြီး 3 ရက်အကြာ",
    "after-7": "ရက်လွန်ပြီး 7 ရက်အကြာ",
    "after-14": "ရက်လွန်ပြီး 14 ရက်အကြာ",
  },
);

/** The settlement currency fields. */
export const SETTLEMENT_MESSAGES = defineMessages(
  {
    same: "Same as invoice currency",
    currency: "Settlement currency",
    rate: "Exchange rate",
    hint: "How many {unit} 1 {currency} buys",
    unit: "units of the settlement currency",
    rateDate: "Rate date",
  },
  {
    same: "ငွေတောင်းခံလွှာ ငွေကြေးအတိုင်း",
    currency: "ငွေရှင်းမည့် ငွေကြေး",
    rate: "ငွေလဲနှုန်း",
    hint: "1 {currency} လျှင် {unit} မည်မျှ ရသည်",
    unit: "ငွေရှင်းမည့် ငွေကြေး ယူနစ်",
    rateDate: "ငွေလဲနှုန်း ရက်စွဲ",
  },
);
