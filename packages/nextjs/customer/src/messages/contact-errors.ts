import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** Every message the contact and recipient rules write. */
export const CONTACT_ERRORS = defineMessages(
  {
    nameRequired: "Name is required",
    emailRequired: "Email is required",
    roleRequired: "Role is required",
    nameTooLong: "Name must be at most {max} characters",
    emailTooLong: "Email must be at most {max} characters",
    roleTooLong: "Role must be at most {max} characters",
    invalidEmail: "Enter a valid email address",
    invalidRecipient: "Choose To, CC or Not sent",
    invalidRecipientFor: "Choose To, CC or Not sent for {name}",
    needsTo: "Choose at least one contact to receive invoice emails as To",
    duplicateEmail: "Another contact already uses this email",
    conflict: "The contacts changed while you were editing. Try again.",
  },
  {
    nameRequired: "အမည် ဖြည့်ရန် လိုအပ်ပါသည်",
    emailRequired: "အီးမေးလ် ဖြည့်ရန် လိုအပ်ပါသည်",
    roleRequired: "ရာထူး ဖြည့်ရန် လိုအပ်ပါသည်",
    nameTooLong: "အမည်သည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    emailTooLong: "အီးမေးလ်သည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    roleTooLong: "ရာထူးသည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    invalidEmail: "မှန်ကန်သော အီးမေးလ်လိပ်စာကို ထည့်ပါ",
    invalidRecipient: "“သို့”၊ “မိတ္တူ” သို့မဟုတ် “မပို့ပါ” ကို ရွေးပါ",
    invalidRecipientFor: "{name} အတွက် “သို့”၊ “မိတ္တူ” သို့မဟုတ် “မပို့ပါ” ကို ရွေးပါ",
    needsTo: "ငွေတောင်းခံလွှာ အီးမေးလ်ကို “သို့” အဖြစ် လက်ခံမည့် ဆက်သွယ်ရန်ပုဂ္ဂိုလ် အနည်းဆုံး တစ်ဦး ရွေးပါ",
    duplicateEmail: "ဤအီးမေးလ်ကို အခြား ဆက်သွယ်ရန်ပုဂ္ဂိုလ်က သုံးထားပြီးဖြစ်ပါသည်",
    conflict: "သင် ပြင်ဆင်နေစဉ် ဆက်သွယ်ရန်ပုဂ္ဂိုလ်များ ပြောင်းလဲသွားပါသည်။ ထပ်စမ်းကြည့်ပါ။",
  },
);
