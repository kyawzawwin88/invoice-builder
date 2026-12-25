import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The send step of an issued invoice. */
export const SEND_EMAIL_MESSAGES = defineMessages(
  {
    heading: "Email invoice",
    noOne: "no one",
    toLine: "To: {emails}",
    ccLine: "CC: {emails}",
    invoiceLine: "Invoice: {number}",
    attachmentLine: "Attachment: {name}",
    mayArrive: "An earlier email is unconfirmed and may have arrived, so the {term} could get it twice.",
    noContacts: "This {term} has no contacts, so the email goes to {email}.",
    sentTo: "Sent to {emails}",
    sentCc: ", CC {emails}",
    confirmTitle: "Send invoice email?",
    confirm: "Send email",
    send: "Send invoice email",
  },
  {
    heading: "ငွေတောင်းခံလွှာ အီးမေးလ်ပို့ရန်",
    noOne: "မည်သူမျှ မရှိ",
    toLine: "သို့ - {emails}",
    ccLine: "မိတ္တူ - {emails}",
    invoiceLine: "ငွေတောင်းခံလွှာ - {number}",
    attachmentLine: "ပူးတွဲဖိုင် - {name}",
    mayArrive: "ယခင်အီးမေးလ်ကို အတည်မပြုနိုင်သေးသော်လည်း ရောက်ရှိနိုင်သဖြင့် {term}ထံ နှစ်ကြိမ် ရောက်နိုင်ပါသည်။",
    noContacts: "ဤ{term}တွင် ဆက်သွယ်ရန်ပုဂ္ဂိုလ် မရှိသဖြင့် အီးမေးလ်ကို {email} သို့ ပို့ပါမည်။",
    sentTo: "{emails} သို့ ပို့ပြီးပါပြီ",
    sentCc: "၊ မိတ္တူ {emails}",
    confirmTitle: "ငွေတောင်းခံလွှာ အီးမေးလ် ပို့မလား။",
    confirm: "အီးမေးလ်ပို့ရန်",
    send: "ငွေတောင်းခံလွှာ အီးမေးလ်ပို့ရန်",
  },
);
