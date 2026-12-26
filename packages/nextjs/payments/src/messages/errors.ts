import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const PAYMENT_ERRORS = defineMessages(
  {
    setupTokenMissing: "Set up a payment method first to get the provider's token",
    consentRequired: "Agree to automatic charging to turn on autopay",
    providerStart: "The payment provider could not start a payment method setup",
    providerSave: "The payment provider could not save this payment method",
    providerUse: "The payment provider could not use this payment method",
  },
  {
    setupTokenMissing: "ဝန်ဆောင်မှုပေးသူ၏ တိုကင်ကို ရရန် ငွေပေးချေနည်းကို အရင် ထည့်သွင်းပါ",
    consentRequired: "အလိုအလျောက် ငွေဖြတ်ခြင်း ဖွင့်ရန် အလိုအလျောက် ဖြတ်တောက်မှုကို သဘောတူပါ",
    providerStart: "ငွေပေးချေမှု ဝန်ဆောင်မှုပေးသူက ငွေပေးချေနည်း ထည့်သွင်းခြင်းကို မစတင်နိုင်ပါ",
    providerSave: "ငွေပေးချေမှု ဝန်ဆောင်မှုပေးသူက ဤငွေပေးချေနည်းကို မသိမ်းဆည်းနိုင်ပါ",
    providerUse: "ငွေပေးချေမှု ဝန်ဆောင်မှုပေးသူက ဤငွေပေးချေနည်းကို အသုံးမပြုနိုင်ပါ",
  },
);

export type PaymentErrorKey = keyof typeof PAYMENT_ERRORS.en;
