import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The autopay setup form. `consent` is also the wording stored with the consent record. */
export const SETUP_MESSAGES = defineMessages(
  {
    tokenLabel: "Payment method token from the provider",
    asking: "Asking the provider…",
    retry: "Try again",
    save: "Save and turn on autopay",
    consent:
      "I agree that this payment method is charged automatically when a recurring invoice for this {term} falls due.",
  },
  {
    tokenLabel: "ဝန်ဆောင်မှုပေးသူထံမှ ငွေပေးချေနည်း တိုကင်",
    asking: "ဝန်ဆောင်မှုပေးသူထံ တောင်းခံနေသည်…",
    retry: "ထပ်ကြိုးစားရန်",
    save: "သိမ်းပြီး အလိုအလျောက် ငွေဖြတ်ခြင်း ဖွင့်ရန်",
    consent:
      "ဤ{term}၏ ထပ်ခါတလဲလဲ ငွေတောင်းခံလွှာ ပေးချေရမည့်ရက် ရောက်သည့်အခါ ဤငွေပေးချေနည်းမှ အလိုအလျောက် ဖြတ်တောက်ခြင်းကို ကျွန်ုပ် သဘောတူပါသည်။",
  },
);
