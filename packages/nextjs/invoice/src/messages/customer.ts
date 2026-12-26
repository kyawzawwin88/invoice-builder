import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** One billed party's invoices and what is owed. */
export const CUSTOMER_INVOICES_MESSAGES = defineMessages(
  {
    outstanding: "Outstanding",
    overdue: "Overdue",
    overdueCount: "Overdue ({count})",
    open: "Open invoices",
    lastStatement: "Last statement",
    never: "Never",
    title: "Invoices",
    caption: "Invoices, newest first",
    created: "Created",
    issueDate: "Issue date",
    dueDate: "Due date",
    status: "Status",
    total: "Total",
    balance: "Balance",
    newInvoice: "New invoice",
    empty: "No invoices yet. Invoices you create for this {term} show up here with their due date and status.",
    createFirst: "Create invoice",
  },
  {
    outstanding: "ရရန်ကျန်ငွေ",
    overdue: "ရက်လွန်",
    overdueCount: "ရက်လွန် ({count})",
    open: "မရှင်းရသေးသော ငွေတောင်းခံလွှာများ",
    lastStatement: "နောက်ဆုံး ငွေစာရင်းရှင်းတမ်း",
    never: "မပို့ဖူးပါ",
    title: "ငွေတောင်းခံလွှာများ",
    caption: "ငွေတောင်းခံလွှာများ၊ အသစ်ဆုံးမှ စ၍",
    created: "ဖန်တီးသည့်ရက်",
    issueDate: "ထုတ်သည့်ရက်",
    dueDate: "ပေးချေရမည့်ရက်",
    status: "အခြေအနေ",
    total: "စုစုပေါင်း",
    balance: "ကျန်ငွေ",
    newInvoice: "ငွေတောင်းခံလွှာ အသစ်",
    empty: "ငွေတောင်းခံလွှာ မရှိသေးပါ။ ဤ{term}အတွက် ဖန်တီးသော ငွေတောင်းခံလွှာများကို ပေးချေရမည့်ရက်နှင့် အခြေအနေတို့ဖြင့် ဤနေရာတွင် ပြပါမည်။",
    createFirst: "ငွေတောင်းခံလွှာ ဖန်တီးရန်",
  },
);

/** How one billed party pays. */
export const INSIGHT_MESSAGES = defineMessages(
  {
    title: "Payment behaviour",
    latePayer: "Late payer",
    averageDays: "Average days to pay",
    days: "{count} days",
    onTime: "On-time rate",
    late: "Paid late",
    lastPayment: "Last payment",
    progress: "{count} of {needed} paid invoices needed",
    later: "Then you see here how fast this {term} pays, and how often on time.",
  },
  {
    title: "ငွေပေးချေမှု အလေ့အထ",
    latePayer: "နောက်ကျပေးချေသူ",
    averageDays: "ပေးချေရန် ပျမ်းမျှကြာရက်",
    days: "{count} ရက်",
    onTime: "အချိန်မီပေးချေမှုနှုန်း",
    late: "နောက်ကျပေးချေမှု",
    lastPayment: "နောက်ဆုံး ပေးချေမှု",
    progress: "ပေးချေပြီး ငွေတောင်းခံလွှာ လိုအပ်သော {needed} ခုအနက် {count} ခု ရှိသည်",
    later: "ထို့နောက် ဤ{term} မည်မျှမြန်မြန် ပေးချေပြီး မည်မျှ အချိန်မီသည်ကို ဤနေရာတွင် မြင်ရပါမည်။",
  },
);
