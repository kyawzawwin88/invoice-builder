import { defineMessages, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";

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

const AUTOPAY_FAILED =
  /^Autopay could not charge invoice (\S+) for (\S+) \((.*)\)\. Autopay stays on; turn it off or save a new payment method\.$/;
const PORTAL_FAILED = /^A payment of invoice (\S+) from the client portal failed \((.*)\)\.$/;

/** The stored notice in the user's language; an unknown one is shown as stored. */
export function translateNotice(stored: string, t: Translate<typeof NOTICE_MESSAGES.en>): string {
  const autopay = AUTOPAY_FAILED.exec(stored);
  if (autopay) {
    const [, invoiceId, period, reason] = autopay;
    return t("autopayFailed", { invoiceId, period, reason });
  }
  const portal = PORTAL_FAILED.exec(stored);
  return portal ? t("portalFailed", { invoiceId: portal[1], reason: portal[2] }) : stored;
}
