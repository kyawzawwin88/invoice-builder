import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const EMAIL_ERRORS = defineMessages(
  {
    inProgress: "An email for this invoice is already being sent.",
    reload: "Reload the page and try again.",
    noRetry: "A payment reminder cannot be retried.",
    expired:
      "It is too long since this email was first sent to retry it safely. Check with the {term} before sending again.",
  },
  {
    inProgress: "ဤငွေတောင်းခံလွှာအတွက် အီးမေးလ် ပို့နေဆဲ ဖြစ်ပါသည်။",
    reload: "စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်ကြိုးစားပါ။",
    noRetry: "ငွေပေးချေရန် သတိပေးချက်ကို ထပ်ပို့၍ မရပါ။",
    expired: "ဤအီးမေးလ်ကို ပထမဆုံး ပို့ပြီးသည်မှာ ကြာလွန်းသဖြင့် လုံခြုံစွာ ထပ်မပို့နိုင်ပါ။ ထပ်မပို့မီ {term}နှင့် အတည်ပြုပါ။",
  },
);
