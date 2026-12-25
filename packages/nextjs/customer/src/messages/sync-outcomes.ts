import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The outcome of a sync page action; the keys are the `notice` and `problem` codes in the URL. */
export const SYNC_NOTICES = defineMessages(
  {
    connected: "{provider} connected.",
    disconnected: "{provider} disconnected. {Terms} already synced were kept.",
    "mapping-saved": "{provider} field mapping saved.",
    synced: "{provider} sync finished. See the result below.",
  },
  {
    connected: "{provider} နှင့် ချိတ်ဆက်ပြီးပါပြီ။",
    disconnected: "{provider} နှင့် အဆက်ဖြတ်ပြီးပါပြီ။ စင့်ခ်လုပ်ပြီးသား {term} များကို ထားရှိပါသည်။",
    "mapping-saved": "{provider} အချက်အလက်ကွက် တွဲဆက်မှုကို သိမ်းပြီးပါပြီ။",
    synced: "{provider} စင့်ခ်လုပ်ပြီးပါပြီ။ ရလဒ်ကို အောက်တွင် ကြည့်ပါ။",
  },
);

export const SYNC_PROBLEMS = defineMessages(
  {
    "not-configured": "{provider} is not set up for this app yet.",
    "invalid-state": "The {provider} sign-in request expired or was not started here. Start again.",
    denied: "{provider} access was not approved.",
    "connect-failed": "{provider} could not be connected. Try again.",
    "not-connected": "Connect {provider} first.",
    busy: "A {provider} sync is already running. Wait for it to finish.",
    "mapping-incomplete": "Map both Name and Billing email: every {term} needs them.",
  },
  {
    "not-configured": "ဤအက်ပ်အတွက် {provider} ကို မပြင်ဆင်ရသေးပါ။",
    "invalid-state": "{provider} သို့ ဝင်ရောက်ရန် တောင်းဆိုမှု သက်တမ်းကုန်သွားပါပြီ သို့မဟုတ် ဤနေရာမှ စတင်ခဲ့ခြင်း မဟုတ်ပါ။ ပြန်စပါ။",
    denied: "{provider} ဝင်ရောက်ခွင့်ကို အတည်မပြုခဲ့ပါ။",
    "connect-failed": "{provider} နှင့် ချိတ်ဆက်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    "not-connected": "{provider} နှင့် အရင် ချိတ်ဆက်ပါ။",
    busy: "{provider} စင့်ခ်လုပ်ငန်း လုပ်ဆောင်နေဆဲ ဖြစ်ပါသည်။ ပြီးသည်အထိ စောင့်ပါ။",
    "mapping-incomplete": "အမည်နှင့် ငွေတောင်းခံရန် အီးမေးလ် နှစ်ခုလုံးကို တွဲပေးပါ၊ {term} တိုင်းအတွက် လိုအပ်ပါသည်။",
  },
);
