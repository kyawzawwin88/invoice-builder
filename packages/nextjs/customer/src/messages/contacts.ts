import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const CONTACT_FIELDS = defineMessages(
  { name: "Name", email: "Email", role: "Role", recipient: "Invoice emails" },
  { name: "အမည်", email: "အီးမေးလ်", role: "ရာထူး", recipient: "ငွေတောင်းခံလွှာ အီးမေးလ်" },
);

/** How a contact receives invoice emails. */
export const RECIPIENT_MESSAGES = defineMessages(
  { to: "To", cc: "CC", none: "Not sent" },
  { to: "သို့", cc: "မိတ္တူ", none: "မပို့ပါ" },
);

export const CONTACTS_TEXT = defineMessages(
  {
    title: "Contacts",
    removeRefused: "Keep at least one contact as To before removing this one, or remove the other contacts first.",
    empty: "No contacts yet. Invoice emails go to the billing email.",
    newContact: "New contact",
    contactName: "Contact {name}",
    edit: "Edit {name}",
    add: "Add contact",
    save: "Save contact",
    saved: "Contact saved",
  },
  {
    title: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ်များ",
    removeRefused: "ဤပုဂ္ဂိုလ်ကို မဖယ်ရှားမီ အနည်းဆုံး တစ်ဦးကို “သို့” အဖြစ် ထားပါ၊ သို့မဟုတ် အခြားပုဂ္ဂိုလ်များကို အရင် ဖယ်ရှားပါ။",
    empty: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ် မရှိသေးပါ။ ငွေတောင်းခံလွှာ အီးမေးလ်များကို ငွေတောင်းခံရန် အီးမေးလ်သို့ ပို့ပါမည်။",
    newContact: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ် အသစ်",
    contactName: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ် {name}",
    edit: "{name} ကို ပြင်ဆင်ရန်",
    add: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ် ထည့်မည်",
    save: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ်ကို သိမ်းမည်",
    saved: "ဆက်သွယ်ရန်ပုဂ္ဂိုလ်ကို သိမ်းပြီးပါပြီ",
  },
);
