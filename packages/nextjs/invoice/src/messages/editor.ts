import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The draft editor around its fields. */
export const EDITOR_MESSAGES = defineMessages(
  {
    locked: "The invoice was not saved because it is no longer a draft.",
    view: "View invoice",
    saved: "Invoice saved",
    newCustomer: "New {term}",
  },
  {
    locked: "မူကြမ်း မဟုတ်တော့သဖြင့် ငွေတောင်းခံလွှာကို မသိမ်းခဲ့ပါ။",
    view: "ငွေတောင်းခံလွှာ ကြည့်ရန်",
    saved: "ငွေတောင်းခံလွှာ သိမ်းပြီးပါပြီ",
    newCustomer: "{term} အသစ်",
  },
);
