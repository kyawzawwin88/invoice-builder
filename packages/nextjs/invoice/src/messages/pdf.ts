import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The PDF section of an invoice. */
export const PDF_MESSAGES = defineMessages(
  {
    none: "Not generated",
    pending: "Pending",
    ready: "Ready",
    failed: "Failed",
    noneText: "No PDF of this invoice has been generated.",
    pendingText: "Generating the PDF. This page updates when it is ready.",
    readyText: "The PDF can be downloaded.",
    failedText: "{message} Press Retry PDF to try again.",
    title: "PDF",
    download: "Download PDF",
    retry: "Retry PDF",
    generate: "Generate PDF",
  },
  {
    none: "မထုတ်ရသေး",
    pending: "လုပ်ဆောင်နေ",
    ready: "အသင့်ဖြစ်ပြီ",
    failed: "မအောင်မြင်",
    noneText: "ဤငွေတောင်းခံလွှာ၏ PDF ကို မထုတ်ရသေးပါ။",
    pendingText: "PDF ထုတ်နေသည်။ အသင့်ဖြစ်သောအခါ ဤစာမျက်နှာ ပြောင်းလဲပါမည်။",
    readyText: "PDF ကို ဒေါင်းလုဒ်လုပ်နိုင်ပါပြီ။",
    failedText: "{message} ထပ်ကြိုးစားရန် “PDF ပြန်ထုတ်ရန်” ကို နှိပ်ပါ။",
    title: "PDF",
    download: "PDF ဒေါင်းလုဒ်",
    retry: "PDF ပြန်ထုတ်ရန်",
    generate: "PDF ထုတ်ရန်",
  },
);
