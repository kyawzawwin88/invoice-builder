import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The void step. */
export const VOID_MESSAGES = defineMessages(
  {
    draft: "The invoice was not voided because it has not been issued.",
    void: "The invoice was already void, so nothing was changed.",
    paid: "The invoice was not voided because it is paid.",
    "has-payments": "The invoice was not voided because a payment is recorded on it.",
    failed: "The invoice could not be voided. Reload the page and try again.",
    reason: "Reason for voiding",
    title: "Void invoice",
    question: "Void invoice?",
    warning: "The invoice keeps its number and history but can no longer be paid. This cannot be undone.",
    confirm: "Void",
  },
  {
    draft: "မထုတ်ရသေးသဖြင့် ငွေတောင်းခံလွှာကို မပယ်ဖျက်ခဲ့ပါ။",
    void: "ငွေတောင်းခံလွှာကို ပယ်ဖျက်ပြီးဖြစ်သဖြင့် မည်သည့်အရာမျှ မပြောင်းလဲခဲ့ပါ။",
    paid: "ပေးချေပြီးဖြစ်သဖြင့် ငွေတောင်းခံလွှာကို မပယ်ဖျက်ခဲ့ပါ။",
    "has-payments": "ငွေပေးချေမှု မှတ်တမ်းရှိသဖြင့် ငွေတောင်းခံလွှာကို မပယ်ဖျက်ခဲ့ပါ။",
    failed: "ငွေတောင်းခံလွှာကို ပယ်ဖျက်၍ မရပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်ကြိုးစားပါ။",
    reason: "ပယ်ဖျက်ရသည့် အကြောင်းရင်း",
    title: "ငွေတောင်းခံလွှာ ပယ်ဖျက်ရန်",
    question: "ငွေတောင်းခံလွှာကို ပယ်ဖျက်မလား။",
    warning: "ငွေတောင်းခံလွှာ၏ နံပါတ်နှင့် မှတ်တမ်း ကျန်ရှိမည်ဖြစ်သော်လည်း ပေးချေ၍ မရတော့ပါ။ ဤလုပ်ဆောင်ချက်ကို ပြန်ဖျက်၍ မရပါ။",
    confirm: "ပယ်ဖျက်ရန်",
  },
);

/** The issue step. */
export const ISSUE_MESSAGES = defineMessages(
  {
    notDraft: "The invoice was not issued because it is no longer a draft.",
    incomplete: "The invoice was not issued. Fix what is listed under Before you can issue.",
    failed: "The invoice could not be issued. Reload the page and try again.",
    question: "Issue invoice?",
    warning: "The saved draft gets an invoice number and a due date. This cannot be undone.",
    confirm: "Issue",
    title: "Issue invoice",
  },
  {
    notDraft: "မူကြမ်း မဟုတ်တော့သဖြင့် ငွေတောင်းခံလွှာကို မထုတ်ခဲ့ပါ။",
    incomplete: "ငွေတောင်းခံလွှာကို မထုတ်ခဲ့ပါ။ “ထုတ်မပြန်မီ ပြင်ရန်” အောက်တွင် ဖော်ပြထားသည်များကို ပြင်ပါ။",
    failed: "ငွေတောင်းခံလွှာကို ထုတ်၍ မရပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်ကြိုးစားပါ။",
    question: "ငွေတောင်းခံလွှာကို ထုတ်မလား။",
    warning: "သိမ်းထားသော မူကြမ်းသည် ငွေတောင်းခံလွှာ နံပါတ်နှင့် ပေးချေရမည့်ရက် ရရှိမည်။ ဤလုပ်ဆောင်ချက်ကို ပြန်ဖျက်၍ မရပါ။",
    confirm: "ထုတ်ရန်",
    title: "ငွေတောင်းခံလွှာ ထုတ်ရန်",
  },
);

/** The delete step. */
export const DELETE_MESSAGES = defineMessages(
  {
    "not-draft": "The invoice was not deleted because it is no longer a draft.",
    failed: "The invoice could not be deleted. Reload the page and try again.",
    question: "Delete invoice?",
    warning: "The draft is removed permanently. This cannot be undone.",
    confirm: "Delete",
    title: "Delete invoice",
  },
  {
    "not-draft": "မူကြမ်း မဟုတ်တော့သဖြင့် ငွေတောင်းခံလွှာကို မဖျက်ခဲ့ပါ။",
    failed: "ငွေတောင်းခံလွှာကို ဖျက်၍ မရပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်ကြိုးစားပါ။",
    question: "ငွေတောင်းခံလွှာကို ဖျက်မလား။",
    warning: "မူကြမ်းကို အပြီးတိုင် ဖယ်ရှားပါမည်။ ဤလုပ်ဆောင်ချက်ကို ပြန်ဖျက်၍ မရပါ။",
    confirm: "ဖျက်ရန်",
    title: "ငွေတောင်းခံလွှာ ဖျက်ရန်",
  },
);
