import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The notifier's fixed texts, which are stored with a delivery attempt, some by the reminder run. */
export const DELIVERY_FAILURES = defineMessages(
  {
    notSent: "The email could not be sent",
    providerDown: "The email provider could not be reached",
    providerRejected: "The email provider rejected the message (HTTP {status})",
    localDown: "The local mail server could not be reached. Check that Mailpit is running and that MAILPIT_URL is correct",
    localRejected: "The local mail server rejected the message (HTTP {status})",
    badSender: "Email sending is not configured: NOTIFICATION_FROM must be an email address",
    badTransport: "Email sending is not configured: NOTIFICATION_TRANSPORT must be recording, mailpit or resend",
    missingSetting: "Email sending is not configured: missing environment variable {name}",
  },
  {
    notSent: "အီးမေးလ် ပို့၍ မရပါ",
    providerDown: "အီးမေးလ် ဝန်ဆောင်မှုပေးသူကို ဆက်သွယ်၍ မရပါ",
    providerRejected: "အီးမေးလ် ဝန်ဆောင်မှုပေးသူက စာကို ငြင်းပယ်ခဲ့သည် (HTTP {status})",
    localDown: "စက်တွင်း မေးလ်ဆာဗာကို ဆက်သွယ်၍ မရပါ။ Mailpit ဖွင့်ထားကြောင်းနှင့် MAILPIT_URL မှန်ကြောင်း စစ်ပါ",
    localRejected: "စက်တွင်း မေးလ်ဆာဗာက စာကို ငြင်းပယ်ခဲ့သည် (HTTP {status})",
    badSender: "အီးမေးလ်ပို့ခြင်း မသတ်မှတ်ရသေးပါ။ NOTIFICATION_FROM သည် အီးမေးလ်လိပ်စာ ဖြစ်ရမည်",
    badTransport: "အီးမေးလ်ပို့ခြင်း မသတ်မှတ်ရသေးပါ။ NOTIFICATION_TRANSPORT သည် recording၊ mailpit သို့မဟုတ် resend ဖြစ်ရမည်",
    missingSetting: "အီးမေးလ်ပို့ခြင်း မသတ်မှတ်ရသေးပါ။ ပတ်ဝန်းကျင် ကိန်းရှင် {name} မရှိပါ",
  },
);
