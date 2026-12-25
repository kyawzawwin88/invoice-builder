import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The tabs of the page of one of the people billed. */
export const TAB_MESSAGES = defineMessages(
  {
    contacts: "Contacts",
    records: "Records",
    invoices: "Invoices",
    recurring: "Recurring Invoice",
    noRecurring: "No recurring invoices for this {term} yet.",
    notes: "Notes",
    tags: "Tags",
    payment: "Payment behaviour",
    portal: "Portal",
  },
  {
    contacts: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ်များ",
    records: "မှတ်တမ်းများ",
    invoices: "ငွေတောင်းခံလွှာများ",
    recurring: "ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ",
    noRecurring: "ဤ{term}အတွက် ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ မရှိသေးပါ။",
    notes: "မှတ်စုများ",
    tags: "တဂ်များ",
    payment: "ငွေပေးချေမှု အလေ့အထ",
    portal: "ပေါ်တယ်",
  },
);
