import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The record payment step. */
export const RECORD_PAYMENT_MESSAGES = defineMessages(
  {
    draft: "The payment was not recorded because the invoice has not been issued.",
    void: "The payment was not recorded because the invoice is void.",
    paid: "The payment was not recorded because the invoice is already paid.",
    duplicate: "This payment was already recorded, so it was not added again.",
    failed: "The payment could not be recorded. Reload the page and try again.",
    recorded: "Payment recorded.",
    title: "Record payment",
    remaining: "Remaining balance: {amount}",
    amount: "Amount",
    date: "Payment date",
    reference: "Reference",
  },
  {
    draft: "ငွေတောင်းခံလွှာ မထုတ်ရသေးသဖြင့် ငွေပေးချေမှုကို မမှတ်တမ်းတင်ခဲ့ပါ။",
    void: "ငွေတောင်းခံလွှာ ပယ်ဖျက်ထားသဖြင့် ငွေပေးချေမှုကို မမှတ်တမ်းတင်ခဲ့ပါ။",
    paid: "ငွေတောင်းခံလွှာ ပေးချေပြီးဖြစ်သဖြင့် ငွေပေးချေမှုကို မမှတ်တမ်းတင်ခဲ့ပါ။",
    duplicate: "ဤငွေပေးချေမှုကို မှတ်တမ်းတင်ပြီးဖြစ်သဖြင့် ထပ်မထည့်ခဲ့ပါ။",
    failed: "ငွေပေးချေမှုကို မှတ်တမ်းတင်၍ မရပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်ကြိုးစားပါ။",
    recorded: "ငွေပေးချေမှု မှတ်တမ်းတင်ပြီးပါပြီ။",
    title: "ငွေပေးချေမှု မှတ်တမ်းတင်ရန်",
    remaining: "ကျန်ငွေ - {amount}",
    amount: "ပမာဏ",
    date: "ငွေပေးချေသည့်ရက်",
    reference: "ကိုးကားအမှတ်",
  },
);

/** The payments of an invoice. */
export const HISTORY_MESSAGES = defineMessages(
  {
    "already-reversed": "This payment was already reversed, so nothing was changed.",
    failed: "The payment could not be reversed. Reload the page and try again.",
    title: "Payments",
    reference: "Reference",
    date: "Date",
    amount: "Amount",
    reversal: "Reversal",
    reversalOf: "Reversal of {reference}",
    reversed: "Payment reversed.",
    markedPaid: "This invoice was marked as paid without recorded payments.",
    none: "No payments are recorded.",
    totals: "Payment totals",
    totalPaid: "Total paid",
    remaining: "Remaining balance",
  },
  {
    "already-reversed": "ဤငွေပေးချေမှုကို ပြန်ပြင်ပြီးဖြစ်သဖြင့် မည်သည့်အရာမျှ မပြောင်းလဲခဲ့ပါ။",
    failed: "ငွေပေးချေမှုကို ပြန်ပြင်၍ မရပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်ကြိုးစားပါ။",
    title: "ငွေပေးချေမှုများ",
    reference: "ကိုးကားအမှတ်",
    date: "ရက်စွဲ",
    amount: "ပမာဏ",
    reversal: "ပြန်ပြင်ခြင်း",
    reversalOf: "{reference} ကို ပြန်ပြင်ခြင်း",
    reversed: "ငွေပေးချေမှုကို ပြန်ပြင်ပြီးပါပြီ။",
    markedPaid: "ဤငွေတောင်းခံလွှာကို ငွေပေးချေမှု မှတ်တမ်းမရှိဘဲ ပေးချေပြီးဟု သတ်မှတ်ထားသည်။",
    none: "ငွေပေးချေမှု မှတ်တမ်း မရှိပါ။",
    totals: "ငွေပေးချေမှု စုစုပေါင်းများ",
    totalPaid: "ပေးချေပြီး စုစုပေါင်း",
    remaining: "ကျန်ငွေ",
  },
);

/** The reverse form of one payment. */
export const REVERSE_MESSAGES = defineMessages(
  {
    reason: "Reason for reversing {reference}",
    action: "Reverse payment {reference}",
    question: "Reverse payment {reference}?",
    warning: "The payment and its reversal both stay in the history. This cannot be undone.",
    reverse: "Reverse",
  },
  {
    reason: "{reference} ကို ပြန်ပြင်ရသည့် အကြောင်းရင်း",
    action: "ငွေပေးချေမှု {reference} ကို ပြန်ပြင်ရန်",
    question: "ငွေပေးချေမှု {reference} ကို ပြန်ပြင်မလား။",
    warning: "ငွေပေးချေမှုနှင့် ပြန်ပြင်ချက် နှစ်ခုလုံး မှတ်တမ်းတွင် ကျန်ရှိမည်။ ဤလုပ်ဆောင်ချက်ကို ပြန်ဖျက်၍ မရပါ။",
    reverse: "ပြန်ပြင်ရန်",
  },
);
