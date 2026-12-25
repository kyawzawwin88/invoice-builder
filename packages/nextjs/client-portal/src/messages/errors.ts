import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";
import { PAYMENT_ERRORS } from "@invoice-builder/nextjs-payments/errors";

/** Why a link was not sent or an invoice not paid, including why the payments domain refused. */
export const PORTAL_ERRORS = defineMessages(
  {
    ...PAYMENT_ERRORS.en,
    noEmail: "Add an email address for this {term} before sending a portal link",
    sendFailed: "The email could not be sent",
    unavailable: "Online payment is not available",
    processing: "Your payment is still being processed. Try again in a moment",
    declined: "The payment was declined. Try another payment method",
    notOpen: "This invoice is not open for payment",
    nothingDue: "This invoice has no amount to pay yet",
  },
  {
    ...PAYMENT_ERRORS.my,
    noEmail: "ပေါ်တယ်လင့်ခ် မပို့မီ ဤ{term}အတွက် အီးမေးလ်လိပ်စာ ထည့်ပါ",
    sendFailed: "အီးမေးလ် ပို့၍ မရပါ",
    unavailable: "အွန်လိုင်း ငွေပေးချေမှု မရနိုင်ပါ",
    processing: "သင့်ငွေပေးချေမှုကို ဆောင်ရွက်နေဆဲ ဖြစ်သည်။ ခဏနေ ထပ်ကြိုးစားပါ",
    declined: "ငွေပေးချေမှုကို ငြင်းပယ်ခံရသည်။ အခြား ငွေပေးချေနည်းဖြင့် ကြိုးစားပါ",
    notOpen: "ဤငွေတောင်းခံလွှာကို ပေးချေရန် ဖွင့်မထားပါ",
    nothingDue: "ဤငွေတောင်းခံလွှာတွင် ပေးရန် ငွေပမာဏ မရှိသေးပါ",
  },
);

export type PortalErrorKey = keyof typeof PORTAL_ERRORS.en;
