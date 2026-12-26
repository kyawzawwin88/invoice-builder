import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/**
 * Why a PDF job failed, as the service and the Go worker word it. It is stored as the English text
 * and a page translates it with `translateStored`.
 */
export const PDF_FAILURES = defineMessages(
  {
    pdfQueueFailed: "The PDF could not be queued.",
    pdfTooLarge: "The invoice is too large to turn into a PDF.",
    pdfRenderFailed: "The invoice could not be turned into a PDF.",
    pdfTimedOut: "The PDF took too long.",
  },
  {
    pdfQueueFailed: "PDF ကို တန်းစီစာရင်းသို့ ထည့်၍ မရပါ။",
    pdfTooLarge: "ငွေတောင်းခံလွှာသည် PDF ပြောင်းရန် ကြီးလွန်းသည်။",
    pdfRenderFailed: "ငွေတောင်းခံလွှာကို PDF အဖြစ် ပြောင်း၍ မရပါ။",
    pdfTimedOut: "PDF ထုတ်ရာတွင် အချိန်ကြာလွန်းသွားသည်။",
  },
);
