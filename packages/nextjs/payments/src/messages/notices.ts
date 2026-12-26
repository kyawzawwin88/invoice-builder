import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/**
 * Failed-charge notices are stored in English by the service, some from a background job with no
 * user language. A page translates a known one when it shows it.
 */
export const NOTICE_MESSAGES = defineMessages(
  {
    autopayFailed:
      "Autopay could not charge invoice {invoiceId} for {period} ({reason}). Autopay stays on; turn it off or save a new payment method.",
    portalFailed: "A payment of invoice {invoiceId} from the client portal failed ({reason}).",
  },
  {
    autopayFailed:
      "ငွေတောင်းခံလွှာ {invoiceId} ({period}) အတွက် အလိုအလျောက် ငွေဖြတ်၍ မရပါ ({reason})။ အလိုအလျောက် ငွေဖြတ်ခြင်း ဖွင့်ထားဆဲ ဖြစ်သည်။ ပိတ်ပါ သို့မဟုတ် ငွေပေးချေနည်းအသစ် သိမ်းပါ။",
    portalFailed: "ငွေတောင်းခံလွှာ {invoiceId} ကို ပေးချေသူ ပေါ်တယ်မှ ပေးချေမှု မအောင်မြင်ပါ ({reason})။",
  },
);
